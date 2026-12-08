// standing-wave-machine.scd: a stand-in listener for the program's output, for testing and demos.
// Plays three sources (recordings from samples/, or synthesised stand-ins) through
// one granular voice controlled by /standing-wave-machine/choir (6 numbers, 0-127) on port 1234, and
// prints how many arrive. Run with audio/run.sh [test] [mute]; no IDE or quarks.
(
// ---- WHAT THE SIX SLOTS CONTROL ------------------------------------------------
// /standing-wave-machine/choir carries six numbers, 0-127 (read here as 0-1), in this order. To reassign a slot, put a
// different control name from ~controls on its line. Reassigning changes what
// trained examples mean for that slot (see CLAUDE.md).
~slots = [
	\crossfadeAB,   // 1
	\crossfadeBC,   // 2
	\grainDensity,  // 3
	\grainSize,     // 4
	\filterCutoff,  // 5
	\pitch,         // 6   \reverb also fits here
];

// ---- EVERY CONTROL, AND WHERE IT SITS WHEN NO SLOT DRIVES IT --------------------
~controls = (
	crossfadeAB:  0.0,  // 0 = source A, 1 = source B
	crossfadeBC:  0.0,  // moves the A-B blend towards source C: 0 = none, 1 = all C
	grainDensity: 0.5,  // grains per second, 2 to 60
	grainSize:    0.5,  // grain length, 20 ms to 800 ms
	filterCutoff: 0.7,  // low-pass filter, 200 Hz to 12 kHz
	pitch:        0.5,  // playback speed: 0 = octave down, 0.5 = unchanged, 1 = octave up
	reverb:       0.3,  // reverb wet/dry mix
	source:       0.0,  // one control instead of both crossfades: 0 = A, 0.5 = B, 1 = C
);

// ---- SETTINGS -------------------------------------------------------------------
// Where the program sends its outputs: must match `output` in src/config.ts.
~listenPort = 1234;
~address = '/standing-wave-machine/choir';
~reportEverySeconds = 5;
~serverPort = 57150;     // this patch's own audio server, apart from the default one
~lagTime = 1.0;          // seconds each control takes to glide to a new value
~volume = 0.4;
~standInSeconds = 30;
~samplesDir = thisProcess.nowExecutingPath.dirname +/+ "samples";
~testMode = thisProcess.argv.includesEqual("test");
~muted = thisProcess.argv.includesEqual("mute");

// ---- STAND-INS FOR MISSING RECORDINGS ------------------------------------------
// Each returns `seconds` of mono sound at `sampleRate`, in the spirit of early-1970s
// modular synthesis. They are only used while a recording is missing.

~scaleToPeak = { |samples, peak = 0.5| samples * (peak / samples.abs.maxItem) };

// A: sine drone. Two sines 0.4 Hz apart beat slowly; one has a gentle 0.2 Hz
// vibrato (a ±0.3 % pitch wobble, written as the phase offset it causes).
~standInA = { |sampleRate, seconds|
	~scaleToPeak.(Array.fill((sampleRate * seconds).asInteger, { |i|
		var t = i / sampleRate;
		var vibrato = (110 * 0.003 / 0.2) * cos(2pi * 0.2 * t);
		sin((2pi * 110 * t) - vibrato) + sin(2pi * 110.4 * t)
	}))
};

// B: FM tone. A 220 Hz carrier wobbled by an unrelated 311 Hz modulator gives
// metallic partials; the wobble's depth swells and fades once per loop.
~standInB = { |sampleRate, seconds|
	~scaleToPeak.(Array.fill((sampleRate * seconds).asInteger, { |i|
		var t = i / sampleRate;
		var depth = 2.5 - (1.5 * cos(2pi * t / seconds));
		sin((2pi * 220 * t) + (depth * sin(2pi * 311 * t)))
	}))
};

// C: filtered noise. White noise through a smoothing filter whose brightness and
// loudness drift like gusts of wind. Seeded, so it is the same every run.
~standInC = { |sampleRate, seconds|
	var smoothed = 0;
	thisThread.randSeed = 7;
	~scaleToPeak.(Array.fill((sampleRate * seconds).asInteger, { |i|
		var t = i / sampleRate;
		var brightness = 0.01 + (0.06 * (0.5 + (0.5 * sin(2pi * t / 7.3))));
		var gusts = 0.6 + (0.3 * sin(2pi * t / 11.1)) + (0.1 * sin(2pi * t / 2.9));
		smoothed = smoothed + (brightness * (1.0.rand2 - smoothed));
		smoothed * gusts
	}))
};

// ---- CHECKS ---------------------------------------------------------------------
~checkSlots = {
	var unknown = ~slots.reject { |name| ~controls.includesKey(name) };
	var mixesTwoWays = ~slots.includes(\source) and: {
		~slots.includes(\crossfadeAB) or: { ~slots.includes(\crossfadeBC) }
	};
	case
	{ ~slots.size != 6 } { "~slots must list 6 controls, it lists %".format(~slots.size) }
	{ unknown.notEmpty } { "~slots names unknown controls: %".format(unknown) }
	{ ~slots.asSet.size != ~slots.size } { "~slots lists a control twice: %".format(~slots) }
	{ mixesTwoWays } { "~slots uses \\source together with a crossfade; use one or the other" }
	{ nil }
};

~fail = { |message| ("standing-wave-machine.scd: " ++ message).error; 1.exit };

// ---- SOUND ----------------------------------------------------------------------
~loadSource = { |server, letter, makeStandIn|
	var path = ~samplesDir +/+ letter ++ ".wav";
	if(File.exists(path)) {
		"source %: %".format(letter.toUpper, path).postln;
		// Left channel only: grains are played from mono buffers.
		Buffer.readChannel(server, path, channels: [0])
	} {
		"source %: no samples/%.wav, using the synthesised stand-in".format(letter.toUpper, letter).postln;
		Buffer.loadCollection(server, makeStandIn.(server.sampleRate, ~standInSeconds))
	}
};

~addSynthDef = {
	SynthDef(\standingWaveMachine, { |out = 0, amp = 0.4, lagTime = 1, bufA, bufB, bufC, useSource = 0,
		crossfadeAB = 0, crossfadeBC = 0, grainDensity = 0.5, grainSize = 0.5,
		filterCutoff = 0.7, pitch = 0.5, reverb = 0.3, source = 0|

		var smooth = { |control| Lag.kr(control, lagTime) };
		var sourcePosition = smooth.(source);
		// How far along A -> B, and how far the blend moves towards C.
		var towardsB = Select.kr(useSource, [smooth.(crossfadeAB), (sourcePosition * 2).clip(0, 1)]);
		var towardsC = Select.kr(useSource, [smooth.(crossfadeBC), ((sourcePosition * 2) - 1).clip(0, 1)]);
		// Equal-power levels, so the overall loudness holds steady while blending.
		var levels = [
			cos(towardsB * 0.5pi) * cos(towardsC * 0.5pi),
			sin(towardsB * 0.5pi) * cos(towardsC * 0.5pi),
			sin(towardsC * 0.5pi),
		];
		var grainsPerSecond = smooth.(grainDensity).linexp(0, 1, 2, 60);
		var grainSeconds = smooth.(grainSize).linexp(0, 1, 0.02, 0.8);
		var playbackRate = 2 ** ((smooth.(pitch) * 2) - 1);
		var cutoff = smooth.(filterCutoff).linexp(0, 1, 200, 12000);
		var trigger = Impulse.kr(grainsPerSecond);
		// Grains start near a point that wanders slowly through each sound.
		var position = LFNoise1.kr(0.03).range(0, 1);
		// Overlapping grains add up; scale down so density does not change loudness.
		var overlap = (grainsPerSecond * grainSeconds).max(1);
		var grains = [bufA, bufB, bufC].collect { |buffer, index|
			GrainBuf.ar(2, trigger, grainSeconds, buffer, playbackRate,
				(position + TRand.kr(-0.01, 0.01, trigger)).wrap(0, 1),
				pan: TRand.kr(-0.6, 0.6, trigger)) * levels[index]
		}.sum / overlap.sqrt;
		var filtered = MoogFF.ar(grains, cutoff, 1.5);
		var spacious = FreeVerb2.ar(filtered[0], filtered[1], smooth.(reverb), room: 0.85, damp: 0.4);
		Out.ar(out, Limiter.ar(spacious * amp, 0.9));
	}).add;
};

~setSlots = { |values| ~synth.set(*[~slots, values].flop.flat) };

// ---- LISTEN MODE: driven by the program's output, reporting what arrives ---------
~listen = {
	var received = 0, rejected = 0, lastRejected, quietSeconds = 0;
	OSCdef(\choirOutputs, { |message|
		var values = message.drop(1);
		if(values.size == ~slots.size and: { values.every(_.isNumber) }) {
			received = received + 1;
			~setSlots.(values.collect { |value| (value / 127).clip(0, 1) });
		} {
			rejected = rejected + 1;
			lastRejected = values;
		};
	}, ~address, recvPort: ~listenPort);

	"listening for % on port %".format(~address, ~listenPort).postln;
	Routine({
		loop {
			~reportEverySeconds.wait;
			if(rejected > 0) {
				("standing-wave-machine.scd: ignored % % in the last % s: need % numbers, last got %")
				.format(rejected, ~address, ~reportEverySeconds, ~slots.size, lastRejected).error;
			};
			if(received > 0) {
				quietSeconds = 0;
				"received % % in the last % s".format(received, ~address, ~reportEverySeconds).postln;
			} {
				quietSeconds = quietSeconds + ~reportEverySeconds;
				"nothing on % for % s: is a run-*.ts script running, sending to port %?"
				.format(~address, quietSeconds, ~listenPort).warn;
			};
			received = 0;
			rejected = 0;
		}
	}).play(SystemClock);
};

// ---- TEST MODE: sweeps every control in turn, ignoring /standing-wave-machine/choir ------------
// Each control glides from its default up to 1, down to 0 and back over 12 s.
// Slot controls come first, then the unassigned ones, so they can be auditioned.
// Source A alone is a near-pure sine, on which grain and filter changes barely
// show, so the mix is held at an even blend of A, B and C while non-mix
// controls are swept.
~mixControls = [\crossfadeAB, \crossfadeBC, \source];
~evenBlend = [\crossfadeAB, 0.5, \crossfadeBC, 0.392];  // equal-power: A, B and C each at 1/sqrt(3)
~sweepEverything = {
	var unassigned = ~controls.keys.asArray.sort.reject { |name| ~slots.includes(name) };
	var usesSource = ~slots.includes(\source).binaryValue;
	var defaultBlend = [\crossfadeAB, ~controls[\crossfadeAB], \crossfadeBC, ~controls[\crossfadeBC]];
	"test mode: sweeping every control in turn; /standing-wave-machine/choir is ignored. Ctrl-C to stop.".postln;
	Routine({
		loop {
			(~slots ++ unassigned).do { |name, index|
				var start = ~controls[name];
				var path = Env([start, 1, 0, start], [4, 4, 4]);
				var role = if(index < ~slots.size) { "slot %".format(index + 1) } { "unassigned" };
				"sweeping % (%)".format(name, role).postln;
				// \source only has an effect while it, not the crossfades, sets the mix.
				~synth.set(\useSource, if(name == \source) { 1 } { usesSource });
				~synth.set(*if(~mixControls.includes(name)) { defaultBlend } { ~evenBlend });
				(path.duration / 0.05).asInteger.do { |step|
					~synth.set(name, path.at(step * 0.05));
					0.05.wait;
				};
				~synth.set(name, start);
			};
		}
	}).play(SystemClock);
};

// ---- START ----------------------------------------------------------------------
~slotProblem = ~checkSlots.();
case
{ ~slotProblem.notNil } { ~fail.(~slotProblem) }
{ ~testMode.not and: { thisProcess.openUDPPort(~listenPort).not } } {
	~fail.(("cannot listen on port %: another program (e.g. the listener this patch "
		++ "stands in for) probably holds it. Stop it and try again.").format(~listenPort))
}
{
	~server = Server.named[\standingWaveMachine] ?? { Server(\standingWaveMachine, NetAddr("127.0.0.1", ~serverPort)) };
	~server.options.numInputBusChannels = 0;  // output only, so no microphone permission is needed
	~server.options.numOutputBusChannels = 2;
	// Built-in UGens only, where they can be found: third-party plugins are not
	// needed, and broken ones (e.g. Intel builds on Apple Silicon) slow booting.
	~corePlugins = Platform.resourceDir +/+ "plugins";
	if(PathName(~corePlugins).isFolder) { ~server.options.ugenPluginsPath = ~corePlugins };
	~server.waitForBoot({
		var buffers = [
			~loadSource.(~server, "a", ~standInA),
			~loadSource.(~server, "b", ~standInB),
			~loadSource.(~server, "c", ~standInC),
		];
		~addSynthDef.();
		~server.sync;
		~synth = Synth(\standingWaveMachine, [
			bufA: buffers[0], bufB: buffers[1], bufC: buffers[2],
			useSource: ~slots.includes(\source).binaryValue,
			lagTime: ~lagTime,
			amp: if(~muted) { 0 } { ~volume },
		] ++ ~controls.asPairs, ~server);
		"slots: %".format(~slots).postln;
		if(~muted) { "muted: running silently to check the wiring".postln };
		if(~testMode) { ~sweepEverything.() } { ~listen.() };
	}, 100, { ~fail.("the audio server did not start") });
};
)
