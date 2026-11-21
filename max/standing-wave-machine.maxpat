{
 "patcher": {
  "fileversion": 1,
  "appversion": {
   "major": 8,
   "minor": 6,
   "revision": 5,
   "architecture": "x64",
   "modernui": 1
  },
  "classnamespace": "box",
  "rect": [
   50,
   50,
   1300,
   450
  ],
  "bglocked": 0,
  "openinpresentation": 0,
  "default_fontsize": 12.0,
  "default_fontface": 0,
  "default_fontname": "Arial",
  "gridonopen": 1,
  "gridsize": [
   15,
   15
  ],
  "gridsnaponopen": 1,
  "objectsnaponopen": 1,
  "statusbarvisible": 2,
  "toolbarvisible": 1,
  "boxes": [
   {
    "box": {
     "id": "obj-1",
     "maxclass": "comment",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      10,
      1000,
      22.0
     ],
     "text": "STANDING WAVE MACHINE - test patch for Max. The Node program sends here on port 1234 (output.host in src/config.ts must be this machine, or 255.255.255.255)."
    }
   },
   {
    "box": {
     "id": "obj-2",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      40,
      119,
      22.0
     ],
     "text": "udpreceive 1234",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-3",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      20,
      160,
      240,
      22.0
     ],
     "text": "rnbo~ @title standing-wave-machine",
     "outlettype": [
      "int",
      "list"
     ],
     "patcher": {
      "fileversion": 1,
      "appversion": {
       "major": 8,
       "minor": 6,
       "revision": 5,
       "architecture": "x64",
       "modernui": 1
      },
      "classnamespace": "rnbo",
      "rect": [
       60,
       60,
       1900,
       1000
      ],
      "bglocked": 0,
      "openinpresentation": 0,
      "default_fontsize": 12.0,
      "default_fontface": 0,
      "default_fontname": "Arial",
      "gridonopen": 1,
      "gridsize": [
       15,
       15
      ],
      "gridsnaponopen": 1,
      "objectsnaponopen": 1,
      "statusbarvisible": 2,
      "toolbarvisible": 1,
      "boxes": [
       {
        "box": {
         "id": "obj-1",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          10,
          1400,
          22.0
         ],
         "text": "STANDING WAVE MACHINE - OSC from the batteries -> MIDI. Every battery on its own channel: 11->1 12->2 21->3 22->4 31->5 32->6 41->7 42->8 51->9 52->10 53->11 54->12; choir on 16."
        }
       },
       {
        "box": {
         "id": "obj-2",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          32,
          1000,
          22.0
         ],
         "text": "Layer gains scale velocity (0 = layer silent, 1 = as sent, 2 = louder). Set them from the rnbo~ inspector or the Pi's web interface."
        }
       },
       {
        "box": {
         "id": "obj-3",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 2,
         "patching_rect": [
          20,
          56,
          294,
          22.0
         ],
         "text": "param health_gain @min 0 @max 2 @value 1",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-4",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 2,
         "patching_rect": [
          280,
          56,
          308,
          22.0
         ],
         "text": "param movement_gain @min 0 @max 2 @value 1",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-5",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 2,
         "patching_rect": [
          540,
          56,
          287,
          22.0
         ],
         "text": "param spike_gain @min 0 @max 2 @value 1",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-6",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 2,
         "patching_rect": [
          800,
          56,
          287,
          22.0
         ],
         "text": "param choir_gain @min 0 @max 2 @value 1",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-7",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          110,
          900,
          22.0
         ],
         "text": "HEALTH: /standing-wave-machine/battery/health  id note velocity duration-ms bend(64=none) CC71 CC74 CC91"
        }
       },
       {
        "box": {
         "id": "obj-8",
         "maxclass": "newobj",
         "numinlets": 0,
         "numoutlets": 1,
         "patching_rect": [
          20,
          134,
          322,
          22.0
         ],
         "text": "inport /standing-wave-machine/battery/health",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-9",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 13,
         "patching_rect": [
          20,
          164,
          900,
          22.0
         ],
         "text": "route 11 12 21 22 31 32 41 42 51 52 53 54",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-10",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          194,
          140,
          22.0
         ],
         "text": "bat 11 ch 1"
        }
       },
       {
        "box": {
         "id": "obj-11",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          20,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-12",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          40,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-13",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          40,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-14",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          20,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-15",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          334,
          77,
          22.0
         ],
         "text": "noteout 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-16",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          364,
          77,
          22.0
         ],
         "text": "bendout 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-17",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-18",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-19",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-20",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          170,
          194,
          140,
          22.0
         ],
         "text": "bat 12 ch 2"
        }
       },
       {
        "box": {
         "id": "obj-21",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          170,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-22",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          190,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-23",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          190,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-24",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          170,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-25",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          334,
          77,
          22.0
         ],
         "text": "noteout 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-26",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          170,
          364,
          77,
          22.0
         ],
         "text": "bendout 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-27",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-28",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-29",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-30",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          320,
          194,
          140,
          22.0
         ],
         "text": "bat 21 ch 3"
        }
       },
       {
        "box": {
         "id": "obj-31",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          320,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-32",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          340,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-33",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          340,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-34",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          320,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-35",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          334,
          77,
          22.0
         ],
         "text": "noteout 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-36",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          320,
          364,
          77,
          22.0
         ],
         "text": "bendout 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-37",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-38",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-39",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-40",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          470,
          194,
          140,
          22.0
         ],
         "text": "bat 22 ch 4"
        }
       },
       {
        "box": {
         "id": "obj-41",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          470,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-42",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          490,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-43",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          490,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-44",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          470,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-45",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          334,
          77,
          22.0
         ],
         "text": "noteout 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-46",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          470,
          364,
          77,
          22.0
         ],
         "text": "bendout 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-47",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-48",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-49",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-50",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          620,
          194,
          140,
          22.0
         ],
         "text": "bat 31 ch 5"
        }
       },
       {
        "box": {
         "id": "obj-51",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          620,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-52",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          640,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-53",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          640,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-54",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          620,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-55",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          334,
          77,
          22.0
         ],
         "text": "noteout 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-56",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          620,
          364,
          77,
          22.0
         ],
         "text": "bendout 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-57",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-58",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-59",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-60",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          770,
          194,
          140,
          22.0
         ],
         "text": "bat 32 ch 6"
        }
       },
       {
        "box": {
         "id": "obj-61",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          770,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-62",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          790,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-63",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          790,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-64",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          770,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-65",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          334,
          77,
          22.0
         ],
         "text": "noteout 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-66",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          770,
          364,
          77,
          22.0
         ],
         "text": "bendout 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-67",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-68",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-69",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-70",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          920,
          194,
          140,
          22.0
         ],
         "text": "bat 41 ch 7"
        }
       },
       {
        "box": {
         "id": "obj-71",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          920,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-72",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          940,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-73",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          940,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-74",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          920,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-75",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          334,
          77,
          22.0
         ],
         "text": "noteout 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-76",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          920,
          364,
          77,
          22.0
         ],
         "text": "bendout 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-77",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-78",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-79",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-80",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1070,
          194,
          140,
          22.0
         ],
         "text": "bat 42 ch 8"
        }
       },
       {
        "box": {
         "id": "obj-81",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1070,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-82",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1090,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-83",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1090,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-84",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1070,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-85",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          334,
          77,
          22.0
         ],
         "text": "noteout 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-86",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          364,
          77,
          22.0
         ],
         "text": "bendout 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-87",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-88",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-89",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-90",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1220,
          194,
          140,
          22.0
         ],
         "text": "bat 51 ch 9"
        }
       },
       {
        "box": {
         "id": "obj-91",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1220,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-92",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1240,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-93",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1240,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-94",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1220,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-95",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          334,
          77,
          22.0
         ],
         "text": "noteout 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-96",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          364,
          77,
          22.0
         ],
         "text": "bendout 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-97",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          394,
          91,
          22.0
         ],
         "text": "ctlout 71 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-98",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          422,
          91,
          22.0
         ],
         "text": "ctlout 74 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-99",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          450,
          91,
          22.0
         ],
         "text": "ctlout 91 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-100",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1370,
          194,
          140,
          22.0
         ],
         "text": "bat 52 ch 10"
        }
       },
       {
        "box": {
         "id": "obj-101",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1370,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-102",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1390,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-103",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1390,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-104",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1370,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-105",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          334,
          84,
          22.0
         ],
         "text": "noteout 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-106",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          364,
          84,
          22.0
         ],
         "text": "bendout 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-107",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          394,
          98,
          22.0
         ],
         "text": "ctlout 71 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-108",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          422,
          98,
          22.0
         ],
         "text": "ctlout 74 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-109",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          450,
          98,
          22.0
         ],
         "text": "ctlout 91 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-110",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1520,
          194,
          140,
          22.0
         ],
         "text": "bat 53 ch 11"
        }
       },
       {
        "box": {
         "id": "obj-111",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1520,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-112",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1540,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-113",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1540,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-114",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1520,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-115",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          334,
          84,
          22.0
         ],
         "text": "noteout 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-116",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          364,
          84,
          22.0
         ],
         "text": "bendout 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-117",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          394,
          98,
          22.0
         ],
         "text": "ctlout 71 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-118",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          422,
          98,
          22.0
         ],
         "text": "ctlout 74 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-119",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          450,
          98,
          22.0
         ],
         "text": "ctlout 91 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-120",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1670,
          194,
          140,
          22.0
         ],
         "text": "bat 54 ch 12"
        }
       },
       {
        "box": {
         "id": "obj-121",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1670,
          216,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-122",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1690,
          246,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-123",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1690,
          274,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-124",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1670,
          304,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-125",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          334,
          84,
          22.0
         ],
         "text": "noteout 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-126",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          364,
          84,
          22.0
         ],
         "text": "bendout 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-127",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          394,
          98,
          22.0
         ],
         "text": "ctlout 71 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-128",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          422,
          98,
          22.0
         ],
         "text": "ctlout 74 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-129",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          450,
          98,
          22.0
         ],
         "text": "ctlout 91 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-130",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          510,
          900,
          22.0
         ],
         "text": "MOVEMENT: /standing-wave-machine/battery/movement  id note velocity duration-ms bend(64=none) CC71 CC74 CC91"
        }
       },
       {
        "box": {
         "id": "obj-131",
         "maxclass": "newobj",
         "numinlets": 0,
         "numoutlets": 1,
         "patching_rect": [
          20,
          534,
          336,
          22.0
         ],
         "text": "inport /standing-wave-machine/battery/movement",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-132",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 13,
         "patching_rect": [
          20,
          564,
          900,
          22.0
         ],
         "text": "route 11 12 21 22 31 32 41 42 51 52 53 54",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-133",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          594,
          140,
          22.0
         ],
         "text": "bat 11 ch 1"
        }
       },
       {
        "box": {
         "id": "obj-134",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          20,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-135",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          40,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-136",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          40,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-137",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          20,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-138",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          734,
          77,
          22.0
         ],
         "text": "noteout 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-139",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          764,
          77,
          22.0
         ],
         "text": "bendout 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-140",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-141",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-142",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-143",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          170,
          594,
          140,
          22.0
         ],
         "text": "bat 12 ch 2"
        }
       },
       {
        "box": {
         "id": "obj-144",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          170,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-145",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          190,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-146",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          190,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-147",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          170,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-148",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          734,
          77,
          22.0
         ],
         "text": "noteout 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-149",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          170,
          764,
          77,
          22.0
         ],
         "text": "bendout 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-150",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-151",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-152",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-153",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          320,
          594,
          140,
          22.0
         ],
         "text": "bat 21 ch 3"
        }
       },
       {
        "box": {
         "id": "obj-154",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          320,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-155",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          340,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-156",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          340,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-157",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          320,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-158",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          734,
          77,
          22.0
         ],
         "text": "noteout 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-159",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          320,
          764,
          77,
          22.0
         ],
         "text": "bendout 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-160",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-161",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-162",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-163",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          470,
          594,
          140,
          22.0
         ],
         "text": "bat 22 ch 4"
        }
       },
       {
        "box": {
         "id": "obj-164",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          470,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-165",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          490,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-166",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          490,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-167",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          470,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-168",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          734,
          77,
          22.0
         ],
         "text": "noteout 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-169",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          470,
          764,
          77,
          22.0
         ],
         "text": "bendout 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-170",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-171",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-172",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-173",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          620,
          594,
          140,
          22.0
         ],
         "text": "bat 31 ch 5"
        }
       },
       {
        "box": {
         "id": "obj-174",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          620,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-175",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          640,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-176",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          640,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-177",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          620,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-178",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          734,
          77,
          22.0
         ],
         "text": "noteout 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-179",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          620,
          764,
          77,
          22.0
         ],
         "text": "bendout 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-180",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-181",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-182",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-183",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          770,
          594,
          140,
          22.0
         ],
         "text": "bat 32 ch 6"
        }
       },
       {
        "box": {
         "id": "obj-184",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          770,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-185",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          790,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-186",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          790,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-187",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          770,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-188",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          734,
          77,
          22.0
         ],
         "text": "noteout 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-189",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          770,
          764,
          77,
          22.0
         ],
         "text": "bendout 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-190",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-191",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-192",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-193",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          920,
          594,
          140,
          22.0
         ],
         "text": "bat 41 ch 7"
        }
       },
       {
        "box": {
         "id": "obj-194",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          920,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-195",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          940,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-196",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          940,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-197",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          920,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-198",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          734,
          77,
          22.0
         ],
         "text": "noteout 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-199",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          920,
          764,
          77,
          22.0
         ],
         "text": "bendout 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-200",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-201",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-202",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-203",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1070,
          594,
          140,
          22.0
         ],
         "text": "bat 42 ch 8"
        }
       },
       {
        "box": {
         "id": "obj-204",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1070,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-205",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1090,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-206",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1090,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-207",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1070,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-208",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          734,
          77,
          22.0
         ],
         "text": "noteout 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-209",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          764,
          77,
          22.0
         ],
         "text": "bendout 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-210",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-211",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-212",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-213",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1220,
          594,
          140,
          22.0
         ],
         "text": "bat 51 ch 9"
        }
       },
       {
        "box": {
         "id": "obj-214",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1220,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-215",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1240,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-216",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1240,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-217",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1220,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-218",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          734,
          77,
          22.0
         ],
         "text": "noteout 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-219",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          764,
          77,
          22.0
         ],
         "text": "bendout 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-220",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          794,
          91,
          22.0
         ],
         "text": "ctlout 71 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-221",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          822,
          91,
          22.0
         ],
         "text": "ctlout 74 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-222",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          850,
          91,
          22.0
         ],
         "text": "ctlout 91 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-223",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1370,
          594,
          140,
          22.0
         ],
         "text": "bat 52 ch 10"
        }
       },
       {
        "box": {
         "id": "obj-224",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1370,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-225",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1390,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-226",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1390,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-227",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1370,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-228",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          734,
          84,
          22.0
         ],
         "text": "noteout 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-229",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          764,
          84,
          22.0
         ],
         "text": "bendout 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-230",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          794,
          98,
          22.0
         ],
         "text": "ctlout 71 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-231",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          822,
          98,
          22.0
         ],
         "text": "ctlout 74 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-232",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          850,
          98,
          22.0
         ],
         "text": "ctlout 91 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-233",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1520,
          594,
          140,
          22.0
         ],
         "text": "bat 53 ch 11"
        }
       },
       {
        "box": {
         "id": "obj-234",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1520,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-235",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1540,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-236",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1540,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-237",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1520,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-238",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          734,
          84,
          22.0
         ],
         "text": "noteout 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-239",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          764,
          84,
          22.0
         ],
         "text": "bendout 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-240",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          794,
          98,
          22.0
         ],
         "text": "ctlout 71 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-241",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          822,
          98,
          22.0
         ],
         "text": "ctlout 74 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-242",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          850,
          98,
          22.0
         ],
         "text": "ctlout 91 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-243",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1670,
          594,
          140,
          22.0
         ],
         "text": "bat 54 ch 12"
        }
       },
       {
        "box": {
         "id": "obj-244",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1670,
          616,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-245",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1690,
          646,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-246",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1690,
          674,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-247",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1670,
          704,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-248",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          734,
          84,
          22.0
         ],
         "text": "noteout 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-249",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          764,
          84,
          22.0
         ],
         "text": "bendout 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-250",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          794,
          98,
          22.0
         ],
         "text": "ctlout 71 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-251",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          822,
          98,
          22.0
         ],
         "text": "ctlout 74 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-252",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          850,
          98,
          22.0
         ],
         "text": "ctlout 91 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-253",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          910,
          900,
          22.0
         ],
         "text": "SPIKE: /standing-wave-machine/spike  id note velocity duration-ms bend(64=none) CC71 CC74 CC91"
        }
       },
       {
        "box": {
         "id": "obj-254",
         "maxclass": "newobj",
         "numinlets": 0,
         "numoutlets": 1,
         "patching_rect": [
          20,
          934,
          259,
          22.0
         ],
         "text": "inport /standing-wave-machine/spike",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-255",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 13,
         "patching_rect": [
          20,
          964,
          900,
          22.0
         ],
         "text": "route 11 12 21 22 31 32 41 42 51 52 53 54",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-256",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          994,
          140,
          22.0
         ],
         "text": "bat 11 ch 1"
        }
       },
       {
        "box": {
         "id": "obj-257",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          20,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-258",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          40,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-259",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          40,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-260",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          20,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-261",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1134,
          77,
          22.0
         ],
         "text": "noteout 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-262",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1164,
          77,
          22.0
         ],
         "text": "bendout 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-263",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-264",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-265",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-266",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          170,
          994,
          140,
          22.0
         ],
         "text": "bat 12 ch 2"
        }
       },
       {
        "box": {
         "id": "obj-267",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          170,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-268",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          190,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-269",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          190,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-270",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          170,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-271",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1134,
          77,
          22.0
         ],
         "text": "noteout 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-272",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1164,
          77,
          22.0
         ],
         "text": "bendout 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-273",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-274",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-275",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-276",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          320,
          994,
          140,
          22.0
         ],
         "text": "bat 21 ch 3"
        }
       },
       {
        "box": {
         "id": "obj-277",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          320,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-278",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          340,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-279",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          340,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-280",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          320,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-281",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1134,
          77,
          22.0
         ],
         "text": "noteout 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-282",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1164,
          77,
          22.0
         ],
         "text": "bendout 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-283",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-284",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-285",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-286",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          470,
          994,
          140,
          22.0
         ],
         "text": "bat 22 ch 4"
        }
       },
       {
        "box": {
         "id": "obj-287",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          470,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-288",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          490,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-289",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          490,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-290",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          470,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-291",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1134,
          77,
          22.0
         ],
         "text": "noteout 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-292",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1164,
          77,
          22.0
         ],
         "text": "bendout 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-293",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-294",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-295",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-296",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          620,
          994,
          140,
          22.0
         ],
         "text": "bat 31 ch 5"
        }
       },
       {
        "box": {
         "id": "obj-297",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          620,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-298",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          640,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-299",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          640,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-300",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          620,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-301",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1134,
          77,
          22.0
         ],
         "text": "noteout 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-302",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1164,
          77,
          22.0
         ],
         "text": "bendout 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-303",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-304",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-305",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-306",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          770,
          994,
          140,
          22.0
         ],
         "text": "bat 32 ch 6"
        }
       },
       {
        "box": {
         "id": "obj-307",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          770,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-308",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          790,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-309",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          790,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-310",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          770,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-311",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1134,
          77,
          22.0
         ],
         "text": "noteout 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-312",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1164,
          77,
          22.0
         ],
         "text": "bendout 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-313",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-314",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-315",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-316",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          920,
          994,
          140,
          22.0
         ],
         "text": "bat 41 ch 7"
        }
       },
       {
        "box": {
         "id": "obj-317",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          920,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-318",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          940,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-319",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          940,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-320",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          920,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-321",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1134,
          77,
          22.0
         ],
         "text": "noteout 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-322",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1164,
          77,
          22.0
         ],
         "text": "bendout 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-323",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-324",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-325",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-326",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1070,
          994,
          140,
          22.0
         ],
         "text": "bat 42 ch 8"
        }
       },
       {
        "box": {
         "id": "obj-327",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1070,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-328",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1090,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-329",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1090,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-330",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1070,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-331",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1134,
          77,
          22.0
         ],
         "text": "noteout 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-332",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1164,
          77,
          22.0
         ],
         "text": "bendout 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-333",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-334",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-335",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-336",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1220,
          994,
          140,
          22.0
         ],
         "text": "bat 51 ch 9"
        }
       },
       {
        "box": {
         "id": "obj-337",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1220,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-338",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1240,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-339",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1240,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-340",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1220,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-341",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1134,
          77,
          22.0
         ],
         "text": "noteout 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-342",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1164,
          77,
          22.0
         ],
         "text": "bendout 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-343",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1194,
          91,
          22.0
         ],
         "text": "ctlout 71 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-344",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1222,
          91,
          22.0
         ],
         "text": "ctlout 74 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-345",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1250,
          91,
          22.0
         ],
         "text": "ctlout 91 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-346",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1370,
          994,
          140,
          22.0
         ],
         "text": "bat 52 ch 10"
        }
       },
       {
        "box": {
         "id": "obj-347",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1370,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-348",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1390,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-349",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1390,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-350",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1370,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-351",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1134,
          84,
          22.0
         ],
         "text": "noteout 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-352",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1164,
          84,
          22.0
         ],
         "text": "bendout 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-353",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1194,
          98,
          22.0
         ],
         "text": "ctlout 71 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-354",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1222,
          98,
          22.0
         ],
         "text": "ctlout 74 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-355",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1250,
          98,
          22.0
         ],
         "text": "ctlout 91 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-356",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1520,
          994,
          140,
          22.0
         ],
         "text": "bat 53 ch 11"
        }
       },
       {
        "box": {
         "id": "obj-357",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1520,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-358",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1540,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-359",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1540,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-360",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1520,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-361",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1134,
          84,
          22.0
         ],
         "text": "noteout 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-362",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1164,
          84,
          22.0
         ],
         "text": "bendout 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-363",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1194,
          98,
          22.0
         ],
         "text": "ctlout 71 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-364",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1222,
          98,
          22.0
         ],
         "text": "ctlout 74 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-365",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1250,
          98,
          22.0
         ],
         "text": "ctlout 91 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-366",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1670,
          994,
          140,
          22.0
         ],
         "text": "bat 54 ch 12"
        }
       },
       {
        "box": {
         "id": "obj-367",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 7,
         "patching_rect": [
          1670,
          1016,
          140,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-368",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1690,
          1046,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-369",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1690,
          1074,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-370",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 2,
         "patching_rect": [
          1670,
          1104,
          110,
          22.0
         ],
         "text": "makenote 100 250",
         "outlettype": [
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-371",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1134,
          84,
          22.0
         ],
         "text": "noteout 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-372",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1164,
          84,
          22.0
         ],
         "text": "bendout 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-373",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1194,
          98,
          22.0
         ],
         "text": "ctlout 71 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-374",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1222,
          98,
          22.0
         ],
         "text": "ctlout 74 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-375",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1250,
          98,
          22.0
         ],
         "text": "ctlout 91 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-376",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          1310,
          1200,
          22.0
         ],
         "text": "STATE: /standing-wave-machine/battery/state  id mV zone position movement activity -> CC 102 health across the zones (0 dying .. 127 drowned), CC 103 movement, CC 104 board activity"
        }
       },
       {
        "box": {
         "id": "obj-377",
         "maxclass": "newobj",
         "numinlets": 0,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1334,
          315,
          22.0
         ],
         "text": "inport /standing-wave-machine/battery/state",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-378",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 13,
         "patching_rect": [
          20,
          1364,
          900,
          22.0
         ],
         "text": "route 11 12 21 22 31 32 41 42 51 52 53 54",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-379",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          1394,
          140,
          22.0
         ],
         "text": "bat 11 ch 1"
        }
       },
       {
        "box": {
         "id": "obj-380",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          20,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-381",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-382",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-383",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-384",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-385",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-386",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-387",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-388",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-389",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-390",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 1",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-391",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          170,
          1394,
          140,
          22.0
         ],
         "text": "bat 12 ch 2"
        }
       },
       {
        "box": {
         "id": "obj-392",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          170,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-393",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-394",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-395",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-396",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-397",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-398",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-399",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-400",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-401",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-402",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          170,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 2",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-403",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          320,
          1394,
          140,
          22.0
         ],
         "text": "bat 21 ch 3"
        }
       },
       {
        "box": {
         "id": "obj-404",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          320,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-405",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-406",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-407",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-408",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-409",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-410",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-411",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-412",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-413",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-414",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          320,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 3",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-415",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          470,
          1394,
          140,
          22.0
         ],
         "text": "bat 22 ch 4"
        }
       },
       {
        "box": {
         "id": "obj-416",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          470,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-417",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-418",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-419",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-420",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-421",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-422",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-423",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-424",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-425",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-426",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          470,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 4",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-427",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          620,
          1394,
          140,
          22.0
         ],
         "text": "bat 31 ch 5"
        }
       },
       {
        "box": {
         "id": "obj-428",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          620,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-429",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-430",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-431",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-432",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-433",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-434",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-435",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-436",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-437",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-438",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          620,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 5",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-439",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          770,
          1394,
          140,
          22.0
         ],
         "text": "bat 32 ch 6"
        }
       },
       {
        "box": {
         "id": "obj-440",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          770,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-441",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-442",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-443",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-444",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-445",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-446",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-447",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-448",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-449",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-450",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          770,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 6",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-451",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          920,
          1394,
          140,
          22.0
         ],
         "text": "bat 41 ch 7"
        }
       },
       {
        "box": {
         "id": "obj-452",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          920,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-453",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-454",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-455",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-456",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-457",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-458",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-459",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-460",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-461",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-462",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          920,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 7",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-463",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1070,
          1394,
          140,
          22.0
         ],
         "text": "bat 42 ch 8"
        }
       },
       {
        "box": {
         "id": "obj-464",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          1070,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-465",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-466",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-467",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-468",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-469",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-470",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-471",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-472",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-473",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-474",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1070,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 8",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-475",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1220,
          1394,
          140,
          22.0
         ],
         "text": "bat 51 ch 9"
        }
       },
       {
        "box": {
         "id": "obj-476",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          1220,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-477",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-478",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-479",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-480",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1532,
          98,
          22.0
         ],
         "text": "ctlout 102 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-481",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-482",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-483",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1616,
          98,
          22.0
         ],
         "text": "ctlout 103 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-484",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-485",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-486",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1220,
          1700,
          98,
          22.0
         ],
         "text": "ctlout 104 9",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-487",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1370,
          1394,
          140,
          22.0
         ],
         "text": "bat 52 ch 10"
        }
       },
       {
        "box": {
         "id": "obj-488",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          1370,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-489",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-490",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-491",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-492",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1532,
          105,
          22.0
         ],
         "text": "ctlout 102 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-493",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-494",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-495",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1616,
          105,
          22.0
         ],
         "text": "ctlout 103 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-496",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-497",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-498",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1370,
          1700,
          105,
          22.0
         ],
         "text": "ctlout 104 10",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-499",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1520,
          1394,
          140,
          22.0
         ],
         "text": "bat 53 ch 11"
        }
       },
       {
        "box": {
         "id": "obj-500",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          1520,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-501",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-502",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-503",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-504",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1532,
          105,
          22.0
         ],
         "text": "ctlout 102 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-505",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-506",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-507",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1616,
          105,
          22.0
         ],
         "text": "ctlout 103 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-508",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-509",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-510",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1520,
          1700,
          105,
          22.0
         ],
         "text": "ctlout 104 11",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-511",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          1670,
          1394,
          140,
          22.0
         ],
         "text": "bat 54 ch 12"
        }
       },
       {
        "box": {
         "id": "obj-512",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 5,
         "patching_rect": [
          1670,
          1416,
          140,
          22.0
         ],
         "text": "unpack 0. 0 0. 0. 0.",
         "outlettype": [
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-513",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1446,
          42,
          22.0
         ],
         "text": "+ 0.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-514",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1476,
          63,
          22.0
         ],
         "text": "* 31.75",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-515",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1504,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-516",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1532,
          105,
          22.0
         ],
         "text": "ctlout 102 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-517",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1560,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-518",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1588,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-519",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1616,
          105,
          22.0
         ],
         "text": "ctlout 103 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-520",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1644,
          63,
          22.0
         ],
         "text": "* 127.0",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-521",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1672,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-522",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          1670,
          1700,
          105,
          22.0
         ],
         "text": "ctlout 104 12",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-523",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          1760,
          1000,
          22.0
         ],
         "text": "CHOIR: /standing-wave-machine/choir  unity density energy register tension space (0-127) -> CC 20-25 on channel 16, only when a value changes"
        }
       },
       {
        "box": {
         "id": "obj-524",
         "maxclass": "newobj",
         "numinlets": 0,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1784,
          259,
          22.0
         ],
         "text": "inport /standing-wave-machine/choir",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-525",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 6,
         "patching_rect": [
          20,
          1814,
          600,
          22.0
         ],
         "text": "unpack 0 0 0 0 0 0",
         "outlettype": [
          "",
          "",
          "",
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-526",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20,
          1844,
          100,
          22.0
         ],
         "text": "unity"
        }
       },
       {
        "box": {
         "id": "obj-527",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1866,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-528",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1894,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-529",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1922,
          49,
          22.0
         ],
         "text": "trunc",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-530",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 3,
         "patching_rect": [
          20,
          1950,
          56,
          22.0
         ],
         "text": "change",
         "outlettype": [
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-531",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          20,
          1978,
          98,
          22.0
         ],
         "text": "ctlout 20 16",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-532",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          130,
          1844,
          100,
          22.0
         ],
         "text": "density"
        }
       },
       {
        "box": {
         "id": "obj-533",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          130,
          1866,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-534",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          130,
          1894,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-535",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 1,
         "patching_rect": [
          130,
          1922,
          49,
          22.0
         ],
         "text": "trunc",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-536",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 3,
         "patching_rect": [
          130,
          1950,
          56,
          22.0
         ],
         "text": "change",
         "outlettype": [
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-537",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          130,
          1978,
          98,
          22.0
         ],
         "text": "ctlout 21 16",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-538",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          240,
          1844,
          100,
          22.0
         ],
         "text": "energy"
        }
       },
       {
        "box": {
         "id": "obj-539",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          240,
          1866,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-540",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          240,
          1894,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-541",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 1,
         "patching_rect": [
          240,
          1922,
          49,
          22.0
         ],
         "text": "trunc",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-542",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 3,
         "patching_rect": [
          240,
          1950,
          56,
          22.0
         ],
         "text": "change",
         "outlettype": [
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-543",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          240,
          1978,
          98,
          22.0
         ],
         "text": "ctlout 22 16",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-544",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          350,
          1844,
          100,
          22.0
         ],
         "text": "register"
        }
       },
       {
        "box": {
         "id": "obj-545",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          350,
          1866,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-546",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          350,
          1894,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-547",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 1,
         "patching_rect": [
          350,
          1922,
          49,
          22.0
         ],
         "text": "trunc",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-548",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 3,
         "patching_rect": [
          350,
          1950,
          56,
          22.0
         ],
         "text": "change",
         "outlettype": [
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-549",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          350,
          1978,
          98,
          22.0
         ],
         "text": "ctlout 23 16",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-550",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          460,
          1844,
          100,
          22.0
         ],
         "text": "tension"
        }
       },
       {
        "box": {
         "id": "obj-551",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          460,
          1866,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-552",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          460,
          1894,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-553",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 1,
         "patching_rect": [
          460,
          1922,
          49,
          22.0
         ],
         "text": "trunc",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-554",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 3,
         "patching_rect": [
          460,
          1950,
          56,
          22.0
         ],
         "text": "change",
         "outlettype": [
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-555",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          460,
          1978,
          98,
          22.0
         ],
         "text": "ctlout 24 16",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-556",
         "maxclass": "comment",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          570,
          1844,
          100,
          22.0
         ],
         "text": "space"
        }
       },
       {
        "box": {
         "id": "obj-557",
         "maxclass": "newobj",
         "numinlets": 2,
         "numoutlets": 1,
         "patching_rect": [
          570,
          1866,
          42,
          22.0
         ],
         "text": "* 1.",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-558",
         "maxclass": "newobj",
         "numinlets": 3,
         "numoutlets": 1,
         "patching_rect": [
          570,
          1894,
          84,
          22.0
         ],
         "text": "clip 0 127",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-559",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 1,
         "patching_rect": [
          570,
          1922,
          49,
          22.0
         ],
         "text": "trunc",
         "outlettype": [
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-560",
         "maxclass": "newobj",
         "numinlets": 1,
         "numoutlets": 3,
         "patching_rect": [
          570,
          1950,
          56,
          22.0
         ],
         "text": "change",
         "outlettype": [
          "",
          "",
          ""
         ]
        }
       },
       {
        "box": {
         "id": "obj-561",
         "maxclass": "newobj",
         "numinlets": 4,
         "numoutlets": 1,
         "patching_rect": [
          570,
          1978,
          98,
          22.0
         ],
         "text": "ctlout 25 16",
         "outlettype": [
          ""
         ]
        }
       }
      ],
      "lines": [
       {
        "patchline": {
         "source": [
          "obj-8",
          0
         ],
         "destination": [
          "obj-9",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          0
         ],
         "destination": [
          "obj-11",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-12",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          1
         ],
         "destination": [
          "obj-12",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-12",
          0
         ],
         "destination": [
          "obj-13",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-13",
          0
         ],
         "destination": [
          "obj-14",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          2
         ],
         "destination": [
          "obj-14",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          0
         ],
         "destination": [
          "obj-14",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-14",
          0
         ],
         "destination": [
          "obj-15",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-14",
          1
         ],
         "destination": [
          "obj-15",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          3
         ],
         "destination": [
          "obj-16",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          4
         ],
         "destination": [
          "obj-17",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          5
         ],
         "destination": [
          "obj-18",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-11",
          6
         ],
         "destination": [
          "obj-19",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          1
         ],
         "destination": [
          "obj-21",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-22",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          1
         ],
         "destination": [
          "obj-22",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-22",
          0
         ],
         "destination": [
          "obj-23",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-23",
          0
         ],
         "destination": [
          "obj-24",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          2
         ],
         "destination": [
          "obj-24",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          0
         ],
         "destination": [
          "obj-24",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-24",
          0
         ],
         "destination": [
          "obj-25",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-24",
          1
         ],
         "destination": [
          "obj-25",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          3
         ],
         "destination": [
          "obj-26",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          4
         ],
         "destination": [
          "obj-27",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          5
         ],
         "destination": [
          "obj-28",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-21",
          6
         ],
         "destination": [
          "obj-29",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          2
         ],
         "destination": [
          "obj-31",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-32",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          1
         ],
         "destination": [
          "obj-32",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-32",
          0
         ],
         "destination": [
          "obj-33",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-33",
          0
         ],
         "destination": [
          "obj-34",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          2
         ],
         "destination": [
          "obj-34",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          0
         ],
         "destination": [
          "obj-34",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-34",
          0
         ],
         "destination": [
          "obj-35",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-34",
          1
         ],
         "destination": [
          "obj-35",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          3
         ],
         "destination": [
          "obj-36",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          4
         ],
         "destination": [
          "obj-37",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          5
         ],
         "destination": [
          "obj-38",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-31",
          6
         ],
         "destination": [
          "obj-39",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          3
         ],
         "destination": [
          "obj-41",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-42",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          1
         ],
         "destination": [
          "obj-42",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-42",
          0
         ],
         "destination": [
          "obj-43",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-43",
          0
         ],
         "destination": [
          "obj-44",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          2
         ],
         "destination": [
          "obj-44",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          0
         ],
         "destination": [
          "obj-44",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-44",
          0
         ],
         "destination": [
          "obj-45",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-44",
          1
         ],
         "destination": [
          "obj-45",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          3
         ],
         "destination": [
          "obj-46",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          4
         ],
         "destination": [
          "obj-47",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          5
         ],
         "destination": [
          "obj-48",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-41",
          6
         ],
         "destination": [
          "obj-49",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          4
         ],
         "destination": [
          "obj-51",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-52",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          1
         ],
         "destination": [
          "obj-52",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-52",
          0
         ],
         "destination": [
          "obj-53",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-53",
          0
         ],
         "destination": [
          "obj-54",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          2
         ],
         "destination": [
          "obj-54",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          0
         ],
         "destination": [
          "obj-54",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-54",
          0
         ],
         "destination": [
          "obj-55",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-54",
          1
         ],
         "destination": [
          "obj-55",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          3
         ],
         "destination": [
          "obj-56",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          4
         ],
         "destination": [
          "obj-57",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          5
         ],
         "destination": [
          "obj-58",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-51",
          6
         ],
         "destination": [
          "obj-59",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          5
         ],
         "destination": [
          "obj-61",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-62",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          1
         ],
         "destination": [
          "obj-62",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-62",
          0
         ],
         "destination": [
          "obj-63",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-63",
          0
         ],
         "destination": [
          "obj-64",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          2
         ],
         "destination": [
          "obj-64",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          0
         ],
         "destination": [
          "obj-64",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-64",
          0
         ],
         "destination": [
          "obj-65",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-64",
          1
         ],
         "destination": [
          "obj-65",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          3
         ],
         "destination": [
          "obj-66",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          4
         ],
         "destination": [
          "obj-67",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          5
         ],
         "destination": [
          "obj-68",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-61",
          6
         ],
         "destination": [
          "obj-69",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          6
         ],
         "destination": [
          "obj-71",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-72",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          1
         ],
         "destination": [
          "obj-72",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-72",
          0
         ],
         "destination": [
          "obj-73",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-73",
          0
         ],
         "destination": [
          "obj-74",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          2
         ],
         "destination": [
          "obj-74",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          0
         ],
         "destination": [
          "obj-74",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-74",
          0
         ],
         "destination": [
          "obj-75",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-74",
          1
         ],
         "destination": [
          "obj-75",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          3
         ],
         "destination": [
          "obj-76",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          4
         ],
         "destination": [
          "obj-77",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          5
         ],
         "destination": [
          "obj-78",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-71",
          6
         ],
         "destination": [
          "obj-79",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          7
         ],
         "destination": [
          "obj-81",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-82",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          1
         ],
         "destination": [
          "obj-82",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-82",
          0
         ],
         "destination": [
          "obj-83",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-83",
          0
         ],
         "destination": [
          "obj-84",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          2
         ],
         "destination": [
          "obj-84",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          0
         ],
         "destination": [
          "obj-84",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-84",
          0
         ],
         "destination": [
          "obj-85",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-84",
          1
         ],
         "destination": [
          "obj-85",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          3
         ],
         "destination": [
          "obj-86",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          4
         ],
         "destination": [
          "obj-87",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          5
         ],
         "destination": [
          "obj-88",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-81",
          6
         ],
         "destination": [
          "obj-89",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          8
         ],
         "destination": [
          "obj-91",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-92",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          1
         ],
         "destination": [
          "obj-92",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-92",
          0
         ],
         "destination": [
          "obj-93",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-93",
          0
         ],
         "destination": [
          "obj-94",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          2
         ],
         "destination": [
          "obj-94",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          0
         ],
         "destination": [
          "obj-94",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-94",
          0
         ],
         "destination": [
          "obj-95",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-94",
          1
         ],
         "destination": [
          "obj-95",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          3
         ],
         "destination": [
          "obj-96",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          4
         ],
         "destination": [
          "obj-97",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          5
         ],
         "destination": [
          "obj-98",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-91",
          6
         ],
         "destination": [
          "obj-99",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          9
         ],
         "destination": [
          "obj-101",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-102",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          1
         ],
         "destination": [
          "obj-102",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-102",
          0
         ],
         "destination": [
          "obj-103",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-103",
          0
         ],
         "destination": [
          "obj-104",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          2
         ],
         "destination": [
          "obj-104",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          0
         ],
         "destination": [
          "obj-104",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-104",
          0
         ],
         "destination": [
          "obj-105",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-104",
          1
         ],
         "destination": [
          "obj-105",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          3
         ],
         "destination": [
          "obj-106",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          4
         ],
         "destination": [
          "obj-107",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          5
         ],
         "destination": [
          "obj-108",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-101",
          6
         ],
         "destination": [
          "obj-109",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          10
         ],
         "destination": [
          "obj-111",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-112",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          1
         ],
         "destination": [
          "obj-112",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-112",
          0
         ],
         "destination": [
          "obj-113",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-113",
          0
         ],
         "destination": [
          "obj-114",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          2
         ],
         "destination": [
          "obj-114",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          0
         ],
         "destination": [
          "obj-114",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-114",
          0
         ],
         "destination": [
          "obj-115",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-114",
          1
         ],
         "destination": [
          "obj-115",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          3
         ],
         "destination": [
          "obj-116",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          4
         ],
         "destination": [
          "obj-117",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          5
         ],
         "destination": [
          "obj-118",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-111",
          6
         ],
         "destination": [
          "obj-119",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-9",
          11
         ],
         "destination": [
          "obj-121",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-3",
          0
         ],
         "destination": [
          "obj-122",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          1
         ],
         "destination": [
          "obj-122",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-122",
          0
         ],
         "destination": [
          "obj-123",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-123",
          0
         ],
         "destination": [
          "obj-124",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          2
         ],
         "destination": [
          "obj-124",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          0
         ],
         "destination": [
          "obj-124",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-124",
          0
         ],
         "destination": [
          "obj-125",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-124",
          1
         ],
         "destination": [
          "obj-125",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          3
         ],
         "destination": [
          "obj-126",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          4
         ],
         "destination": [
          "obj-127",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          5
         ],
         "destination": [
          "obj-128",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-121",
          6
         ],
         "destination": [
          "obj-129",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-131",
          0
         ],
         "destination": [
          "obj-132",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          0
         ],
         "destination": [
          "obj-134",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-135",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          1
         ],
         "destination": [
          "obj-135",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-135",
          0
         ],
         "destination": [
          "obj-136",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-136",
          0
         ],
         "destination": [
          "obj-137",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          2
         ],
         "destination": [
          "obj-137",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          0
         ],
         "destination": [
          "obj-137",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-137",
          0
         ],
         "destination": [
          "obj-138",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-137",
          1
         ],
         "destination": [
          "obj-138",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          3
         ],
         "destination": [
          "obj-139",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          4
         ],
         "destination": [
          "obj-140",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          5
         ],
         "destination": [
          "obj-141",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-134",
          6
         ],
         "destination": [
          "obj-142",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          1
         ],
         "destination": [
          "obj-144",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-145",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          1
         ],
         "destination": [
          "obj-145",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-145",
          0
         ],
         "destination": [
          "obj-146",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-146",
          0
         ],
         "destination": [
          "obj-147",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          2
         ],
         "destination": [
          "obj-147",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          0
         ],
         "destination": [
          "obj-147",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-147",
          0
         ],
         "destination": [
          "obj-148",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-147",
          1
         ],
         "destination": [
          "obj-148",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          3
         ],
         "destination": [
          "obj-149",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          4
         ],
         "destination": [
          "obj-150",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          5
         ],
         "destination": [
          "obj-151",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-144",
          6
         ],
         "destination": [
          "obj-152",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          2
         ],
         "destination": [
          "obj-154",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-155",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          1
         ],
         "destination": [
          "obj-155",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-155",
          0
         ],
         "destination": [
          "obj-156",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-156",
          0
         ],
         "destination": [
          "obj-157",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          2
         ],
         "destination": [
          "obj-157",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          0
         ],
         "destination": [
          "obj-157",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-157",
          0
         ],
         "destination": [
          "obj-158",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-157",
          1
         ],
         "destination": [
          "obj-158",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          3
         ],
         "destination": [
          "obj-159",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          4
         ],
         "destination": [
          "obj-160",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          5
         ],
         "destination": [
          "obj-161",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-154",
          6
         ],
         "destination": [
          "obj-162",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          3
         ],
         "destination": [
          "obj-164",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-165",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          1
         ],
         "destination": [
          "obj-165",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-165",
          0
         ],
         "destination": [
          "obj-166",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-166",
          0
         ],
         "destination": [
          "obj-167",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          2
         ],
         "destination": [
          "obj-167",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          0
         ],
         "destination": [
          "obj-167",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-167",
          0
         ],
         "destination": [
          "obj-168",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-167",
          1
         ],
         "destination": [
          "obj-168",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          3
         ],
         "destination": [
          "obj-169",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          4
         ],
         "destination": [
          "obj-170",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          5
         ],
         "destination": [
          "obj-171",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-164",
          6
         ],
         "destination": [
          "obj-172",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          4
         ],
         "destination": [
          "obj-174",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-175",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          1
         ],
         "destination": [
          "obj-175",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-175",
          0
         ],
         "destination": [
          "obj-176",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-176",
          0
         ],
         "destination": [
          "obj-177",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          2
         ],
         "destination": [
          "obj-177",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          0
         ],
         "destination": [
          "obj-177",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-177",
          0
         ],
         "destination": [
          "obj-178",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-177",
          1
         ],
         "destination": [
          "obj-178",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          3
         ],
         "destination": [
          "obj-179",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          4
         ],
         "destination": [
          "obj-180",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          5
         ],
         "destination": [
          "obj-181",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-174",
          6
         ],
         "destination": [
          "obj-182",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          5
         ],
         "destination": [
          "obj-184",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-185",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          1
         ],
         "destination": [
          "obj-185",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-185",
          0
         ],
         "destination": [
          "obj-186",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-186",
          0
         ],
         "destination": [
          "obj-187",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          2
         ],
         "destination": [
          "obj-187",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          0
         ],
         "destination": [
          "obj-187",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-187",
          0
         ],
         "destination": [
          "obj-188",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-187",
          1
         ],
         "destination": [
          "obj-188",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          3
         ],
         "destination": [
          "obj-189",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          4
         ],
         "destination": [
          "obj-190",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          5
         ],
         "destination": [
          "obj-191",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-184",
          6
         ],
         "destination": [
          "obj-192",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          6
         ],
         "destination": [
          "obj-194",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-195",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          1
         ],
         "destination": [
          "obj-195",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-195",
          0
         ],
         "destination": [
          "obj-196",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-196",
          0
         ],
         "destination": [
          "obj-197",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          2
         ],
         "destination": [
          "obj-197",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          0
         ],
         "destination": [
          "obj-197",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-197",
          0
         ],
         "destination": [
          "obj-198",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-197",
          1
         ],
         "destination": [
          "obj-198",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          3
         ],
         "destination": [
          "obj-199",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          4
         ],
         "destination": [
          "obj-200",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          5
         ],
         "destination": [
          "obj-201",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-194",
          6
         ],
         "destination": [
          "obj-202",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          7
         ],
         "destination": [
          "obj-204",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-205",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          1
         ],
         "destination": [
          "obj-205",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-205",
          0
         ],
         "destination": [
          "obj-206",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-206",
          0
         ],
         "destination": [
          "obj-207",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          2
         ],
         "destination": [
          "obj-207",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          0
         ],
         "destination": [
          "obj-207",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-207",
          0
         ],
         "destination": [
          "obj-208",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-207",
          1
         ],
         "destination": [
          "obj-208",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          3
         ],
         "destination": [
          "obj-209",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          4
         ],
         "destination": [
          "obj-210",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          5
         ],
         "destination": [
          "obj-211",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-204",
          6
         ],
         "destination": [
          "obj-212",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          8
         ],
         "destination": [
          "obj-214",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-215",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          1
         ],
         "destination": [
          "obj-215",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-215",
          0
         ],
         "destination": [
          "obj-216",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-216",
          0
         ],
         "destination": [
          "obj-217",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          2
         ],
         "destination": [
          "obj-217",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          0
         ],
         "destination": [
          "obj-217",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-217",
          0
         ],
         "destination": [
          "obj-218",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-217",
          1
         ],
         "destination": [
          "obj-218",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          3
         ],
         "destination": [
          "obj-219",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          4
         ],
         "destination": [
          "obj-220",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          5
         ],
         "destination": [
          "obj-221",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-214",
          6
         ],
         "destination": [
          "obj-222",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          9
         ],
         "destination": [
          "obj-224",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-225",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          1
         ],
         "destination": [
          "obj-225",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-225",
          0
         ],
         "destination": [
          "obj-226",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-226",
          0
         ],
         "destination": [
          "obj-227",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          2
         ],
         "destination": [
          "obj-227",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          0
         ],
         "destination": [
          "obj-227",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-227",
          0
         ],
         "destination": [
          "obj-228",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-227",
          1
         ],
         "destination": [
          "obj-228",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          3
         ],
         "destination": [
          "obj-229",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          4
         ],
         "destination": [
          "obj-230",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          5
         ],
         "destination": [
          "obj-231",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-224",
          6
         ],
         "destination": [
          "obj-232",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          10
         ],
         "destination": [
          "obj-234",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-235",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          1
         ],
         "destination": [
          "obj-235",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-235",
          0
         ],
         "destination": [
          "obj-236",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-236",
          0
         ],
         "destination": [
          "obj-237",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          2
         ],
         "destination": [
          "obj-237",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          0
         ],
         "destination": [
          "obj-237",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-237",
          0
         ],
         "destination": [
          "obj-238",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-237",
          1
         ],
         "destination": [
          "obj-238",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          3
         ],
         "destination": [
          "obj-239",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          4
         ],
         "destination": [
          "obj-240",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          5
         ],
         "destination": [
          "obj-241",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-234",
          6
         ],
         "destination": [
          "obj-242",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-132",
          11
         ],
         "destination": [
          "obj-244",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-4",
          0
         ],
         "destination": [
          "obj-245",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          1
         ],
         "destination": [
          "obj-245",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-245",
          0
         ],
         "destination": [
          "obj-246",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-246",
          0
         ],
         "destination": [
          "obj-247",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          2
         ],
         "destination": [
          "obj-247",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          0
         ],
         "destination": [
          "obj-247",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-247",
          0
         ],
         "destination": [
          "obj-248",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-247",
          1
         ],
         "destination": [
          "obj-248",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          3
         ],
         "destination": [
          "obj-249",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          4
         ],
         "destination": [
          "obj-250",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          5
         ],
         "destination": [
          "obj-251",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-244",
          6
         ],
         "destination": [
          "obj-252",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-254",
          0
         ],
         "destination": [
          "obj-255",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          0
         ],
         "destination": [
          "obj-257",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-258",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          1
         ],
         "destination": [
          "obj-258",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-258",
          0
         ],
         "destination": [
          "obj-259",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-259",
          0
         ],
         "destination": [
          "obj-260",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          2
         ],
         "destination": [
          "obj-260",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          0
         ],
         "destination": [
          "obj-260",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-260",
          0
         ],
         "destination": [
          "obj-261",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-260",
          1
         ],
         "destination": [
          "obj-261",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          3
         ],
         "destination": [
          "obj-262",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          4
         ],
         "destination": [
          "obj-263",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          5
         ],
         "destination": [
          "obj-264",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-257",
          6
         ],
         "destination": [
          "obj-265",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          1
         ],
         "destination": [
          "obj-267",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-268",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          1
         ],
         "destination": [
          "obj-268",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-268",
          0
         ],
         "destination": [
          "obj-269",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-269",
          0
         ],
         "destination": [
          "obj-270",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          2
         ],
         "destination": [
          "obj-270",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          0
         ],
         "destination": [
          "obj-270",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-270",
          0
         ],
         "destination": [
          "obj-271",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-270",
          1
         ],
         "destination": [
          "obj-271",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          3
         ],
         "destination": [
          "obj-272",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          4
         ],
         "destination": [
          "obj-273",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          5
         ],
         "destination": [
          "obj-274",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-267",
          6
         ],
         "destination": [
          "obj-275",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          2
         ],
         "destination": [
          "obj-277",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-278",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          1
         ],
         "destination": [
          "obj-278",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-278",
          0
         ],
         "destination": [
          "obj-279",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-279",
          0
         ],
         "destination": [
          "obj-280",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          2
         ],
         "destination": [
          "obj-280",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          0
         ],
         "destination": [
          "obj-280",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-280",
          0
         ],
         "destination": [
          "obj-281",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-280",
          1
         ],
         "destination": [
          "obj-281",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          3
         ],
         "destination": [
          "obj-282",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          4
         ],
         "destination": [
          "obj-283",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          5
         ],
         "destination": [
          "obj-284",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-277",
          6
         ],
         "destination": [
          "obj-285",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          3
         ],
         "destination": [
          "obj-287",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-288",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          1
         ],
         "destination": [
          "obj-288",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-288",
          0
         ],
         "destination": [
          "obj-289",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-289",
          0
         ],
         "destination": [
          "obj-290",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          2
         ],
         "destination": [
          "obj-290",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          0
         ],
         "destination": [
          "obj-290",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-290",
          0
         ],
         "destination": [
          "obj-291",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-290",
          1
         ],
         "destination": [
          "obj-291",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          3
         ],
         "destination": [
          "obj-292",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          4
         ],
         "destination": [
          "obj-293",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          5
         ],
         "destination": [
          "obj-294",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-287",
          6
         ],
         "destination": [
          "obj-295",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          4
         ],
         "destination": [
          "obj-297",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-298",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          1
         ],
         "destination": [
          "obj-298",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-298",
          0
         ],
         "destination": [
          "obj-299",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-299",
          0
         ],
         "destination": [
          "obj-300",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          2
         ],
         "destination": [
          "obj-300",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          0
         ],
         "destination": [
          "obj-300",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-300",
          0
         ],
         "destination": [
          "obj-301",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-300",
          1
         ],
         "destination": [
          "obj-301",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          3
         ],
         "destination": [
          "obj-302",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          4
         ],
         "destination": [
          "obj-303",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          5
         ],
         "destination": [
          "obj-304",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-297",
          6
         ],
         "destination": [
          "obj-305",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          5
         ],
         "destination": [
          "obj-307",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-308",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          1
         ],
         "destination": [
          "obj-308",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-308",
          0
         ],
         "destination": [
          "obj-309",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-309",
          0
         ],
         "destination": [
          "obj-310",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          2
         ],
         "destination": [
          "obj-310",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          0
         ],
         "destination": [
          "obj-310",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-310",
          0
         ],
         "destination": [
          "obj-311",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-310",
          1
         ],
         "destination": [
          "obj-311",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          3
         ],
         "destination": [
          "obj-312",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          4
         ],
         "destination": [
          "obj-313",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          5
         ],
         "destination": [
          "obj-314",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-307",
          6
         ],
         "destination": [
          "obj-315",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          6
         ],
         "destination": [
          "obj-317",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-318",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          1
         ],
         "destination": [
          "obj-318",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-318",
          0
         ],
         "destination": [
          "obj-319",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-319",
          0
         ],
         "destination": [
          "obj-320",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          2
         ],
         "destination": [
          "obj-320",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          0
         ],
         "destination": [
          "obj-320",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-320",
          0
         ],
         "destination": [
          "obj-321",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-320",
          1
         ],
         "destination": [
          "obj-321",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          3
         ],
         "destination": [
          "obj-322",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          4
         ],
         "destination": [
          "obj-323",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          5
         ],
         "destination": [
          "obj-324",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-317",
          6
         ],
         "destination": [
          "obj-325",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          7
         ],
         "destination": [
          "obj-327",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-328",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          1
         ],
         "destination": [
          "obj-328",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-328",
          0
         ],
         "destination": [
          "obj-329",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-329",
          0
         ],
         "destination": [
          "obj-330",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          2
         ],
         "destination": [
          "obj-330",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          0
         ],
         "destination": [
          "obj-330",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-330",
          0
         ],
         "destination": [
          "obj-331",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-330",
          1
         ],
         "destination": [
          "obj-331",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          3
         ],
         "destination": [
          "obj-332",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          4
         ],
         "destination": [
          "obj-333",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          5
         ],
         "destination": [
          "obj-334",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-327",
          6
         ],
         "destination": [
          "obj-335",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          8
         ],
         "destination": [
          "obj-337",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-338",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          1
         ],
         "destination": [
          "obj-338",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-338",
          0
         ],
         "destination": [
          "obj-339",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-339",
          0
         ],
         "destination": [
          "obj-340",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          2
         ],
         "destination": [
          "obj-340",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          0
         ],
         "destination": [
          "obj-340",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-340",
          0
         ],
         "destination": [
          "obj-341",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-340",
          1
         ],
         "destination": [
          "obj-341",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          3
         ],
         "destination": [
          "obj-342",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          4
         ],
         "destination": [
          "obj-343",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          5
         ],
         "destination": [
          "obj-344",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-337",
          6
         ],
         "destination": [
          "obj-345",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          9
         ],
         "destination": [
          "obj-347",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-348",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          1
         ],
         "destination": [
          "obj-348",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-348",
          0
         ],
         "destination": [
          "obj-349",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-349",
          0
         ],
         "destination": [
          "obj-350",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          2
         ],
         "destination": [
          "obj-350",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          0
         ],
         "destination": [
          "obj-350",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-350",
          0
         ],
         "destination": [
          "obj-351",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-350",
          1
         ],
         "destination": [
          "obj-351",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          3
         ],
         "destination": [
          "obj-352",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          4
         ],
         "destination": [
          "obj-353",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          5
         ],
         "destination": [
          "obj-354",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-347",
          6
         ],
         "destination": [
          "obj-355",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          10
         ],
         "destination": [
          "obj-357",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-358",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          1
         ],
         "destination": [
          "obj-358",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-358",
          0
         ],
         "destination": [
          "obj-359",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-359",
          0
         ],
         "destination": [
          "obj-360",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          2
         ],
         "destination": [
          "obj-360",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          0
         ],
         "destination": [
          "obj-360",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-360",
          0
         ],
         "destination": [
          "obj-361",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-360",
          1
         ],
         "destination": [
          "obj-361",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          3
         ],
         "destination": [
          "obj-362",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          4
         ],
         "destination": [
          "obj-363",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          5
         ],
         "destination": [
          "obj-364",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-357",
          6
         ],
         "destination": [
          "obj-365",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-255",
          11
         ],
         "destination": [
          "obj-367",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-5",
          0
         ],
         "destination": [
          "obj-368",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          1
         ],
         "destination": [
          "obj-368",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-368",
          0
         ],
         "destination": [
          "obj-369",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-369",
          0
         ],
         "destination": [
          "obj-370",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          2
         ],
         "destination": [
          "obj-370",
          2
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          0
         ],
         "destination": [
          "obj-370",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-370",
          0
         ],
         "destination": [
          "obj-371",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-370",
          1
         ],
         "destination": [
          "obj-371",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          3
         ],
         "destination": [
          "obj-372",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          4
         ],
         "destination": [
          "obj-373",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          5
         ],
         "destination": [
          "obj-374",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-367",
          6
         ],
         "destination": [
          "obj-375",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-377",
          0
         ],
         "destination": [
          "obj-378",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          0
         ],
         "destination": [
          "obj-380",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-380",
          2
         ],
         "destination": [
          "obj-381",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-380",
          1
         ],
         "destination": [
          "obj-381",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-381",
          0
         ],
         "destination": [
          "obj-382",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-382",
          0
         ],
         "destination": [
          "obj-383",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-383",
          0
         ],
         "destination": [
          "obj-384",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-380",
          3
         ],
         "destination": [
          "obj-385",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-385",
          0
         ],
         "destination": [
          "obj-386",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-386",
          0
         ],
         "destination": [
          "obj-387",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-380",
          4
         ],
         "destination": [
          "obj-388",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-388",
          0
         ],
         "destination": [
          "obj-389",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-389",
          0
         ],
         "destination": [
          "obj-390",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          1
         ],
         "destination": [
          "obj-392",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-392",
          2
         ],
         "destination": [
          "obj-393",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-392",
          1
         ],
         "destination": [
          "obj-393",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-393",
          0
         ],
         "destination": [
          "obj-394",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-394",
          0
         ],
         "destination": [
          "obj-395",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-395",
          0
         ],
         "destination": [
          "obj-396",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-392",
          3
         ],
         "destination": [
          "obj-397",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-397",
          0
         ],
         "destination": [
          "obj-398",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-398",
          0
         ],
         "destination": [
          "obj-399",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-392",
          4
         ],
         "destination": [
          "obj-400",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-400",
          0
         ],
         "destination": [
          "obj-401",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-401",
          0
         ],
         "destination": [
          "obj-402",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          2
         ],
         "destination": [
          "obj-404",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-404",
          2
         ],
         "destination": [
          "obj-405",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-404",
          1
         ],
         "destination": [
          "obj-405",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-405",
          0
         ],
         "destination": [
          "obj-406",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-406",
          0
         ],
         "destination": [
          "obj-407",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-407",
          0
         ],
         "destination": [
          "obj-408",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-404",
          3
         ],
         "destination": [
          "obj-409",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-409",
          0
         ],
         "destination": [
          "obj-410",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-410",
          0
         ],
         "destination": [
          "obj-411",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-404",
          4
         ],
         "destination": [
          "obj-412",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-412",
          0
         ],
         "destination": [
          "obj-413",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-413",
          0
         ],
         "destination": [
          "obj-414",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          3
         ],
         "destination": [
          "obj-416",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-416",
          2
         ],
         "destination": [
          "obj-417",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-416",
          1
         ],
         "destination": [
          "obj-417",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-417",
          0
         ],
         "destination": [
          "obj-418",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-418",
          0
         ],
         "destination": [
          "obj-419",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-419",
          0
         ],
         "destination": [
          "obj-420",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-416",
          3
         ],
         "destination": [
          "obj-421",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-421",
          0
         ],
         "destination": [
          "obj-422",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-422",
          0
         ],
         "destination": [
          "obj-423",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-416",
          4
         ],
         "destination": [
          "obj-424",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-424",
          0
         ],
         "destination": [
          "obj-425",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-425",
          0
         ],
         "destination": [
          "obj-426",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          4
         ],
         "destination": [
          "obj-428",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-428",
          2
         ],
         "destination": [
          "obj-429",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-428",
          1
         ],
         "destination": [
          "obj-429",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-429",
          0
         ],
         "destination": [
          "obj-430",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-430",
          0
         ],
         "destination": [
          "obj-431",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-431",
          0
         ],
         "destination": [
          "obj-432",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-428",
          3
         ],
         "destination": [
          "obj-433",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-433",
          0
         ],
         "destination": [
          "obj-434",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-434",
          0
         ],
         "destination": [
          "obj-435",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-428",
          4
         ],
         "destination": [
          "obj-436",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-436",
          0
         ],
         "destination": [
          "obj-437",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-437",
          0
         ],
         "destination": [
          "obj-438",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          5
         ],
         "destination": [
          "obj-440",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-440",
          2
         ],
         "destination": [
          "obj-441",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-440",
          1
         ],
         "destination": [
          "obj-441",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-441",
          0
         ],
         "destination": [
          "obj-442",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-442",
          0
         ],
         "destination": [
          "obj-443",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-443",
          0
         ],
         "destination": [
          "obj-444",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-440",
          3
         ],
         "destination": [
          "obj-445",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-445",
          0
         ],
         "destination": [
          "obj-446",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-446",
          0
         ],
         "destination": [
          "obj-447",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-440",
          4
         ],
         "destination": [
          "obj-448",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-448",
          0
         ],
         "destination": [
          "obj-449",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-449",
          0
         ],
         "destination": [
          "obj-450",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          6
         ],
         "destination": [
          "obj-452",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-452",
          2
         ],
         "destination": [
          "obj-453",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-452",
          1
         ],
         "destination": [
          "obj-453",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-453",
          0
         ],
         "destination": [
          "obj-454",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-454",
          0
         ],
         "destination": [
          "obj-455",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-455",
          0
         ],
         "destination": [
          "obj-456",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-452",
          3
         ],
         "destination": [
          "obj-457",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-457",
          0
         ],
         "destination": [
          "obj-458",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-458",
          0
         ],
         "destination": [
          "obj-459",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-452",
          4
         ],
         "destination": [
          "obj-460",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-460",
          0
         ],
         "destination": [
          "obj-461",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-461",
          0
         ],
         "destination": [
          "obj-462",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          7
         ],
         "destination": [
          "obj-464",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-464",
          2
         ],
         "destination": [
          "obj-465",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-464",
          1
         ],
         "destination": [
          "obj-465",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-465",
          0
         ],
         "destination": [
          "obj-466",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-466",
          0
         ],
         "destination": [
          "obj-467",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-467",
          0
         ],
         "destination": [
          "obj-468",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-464",
          3
         ],
         "destination": [
          "obj-469",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-469",
          0
         ],
         "destination": [
          "obj-470",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-470",
          0
         ],
         "destination": [
          "obj-471",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-464",
          4
         ],
         "destination": [
          "obj-472",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-472",
          0
         ],
         "destination": [
          "obj-473",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-473",
          0
         ],
         "destination": [
          "obj-474",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          8
         ],
         "destination": [
          "obj-476",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-476",
          2
         ],
         "destination": [
          "obj-477",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-476",
          1
         ],
         "destination": [
          "obj-477",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-477",
          0
         ],
         "destination": [
          "obj-478",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-478",
          0
         ],
         "destination": [
          "obj-479",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-479",
          0
         ],
         "destination": [
          "obj-480",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-476",
          3
         ],
         "destination": [
          "obj-481",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-481",
          0
         ],
         "destination": [
          "obj-482",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-482",
          0
         ],
         "destination": [
          "obj-483",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-476",
          4
         ],
         "destination": [
          "obj-484",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-484",
          0
         ],
         "destination": [
          "obj-485",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-485",
          0
         ],
         "destination": [
          "obj-486",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          9
         ],
         "destination": [
          "obj-488",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-488",
          2
         ],
         "destination": [
          "obj-489",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-488",
          1
         ],
         "destination": [
          "obj-489",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-489",
          0
         ],
         "destination": [
          "obj-490",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-490",
          0
         ],
         "destination": [
          "obj-491",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-491",
          0
         ],
         "destination": [
          "obj-492",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-488",
          3
         ],
         "destination": [
          "obj-493",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-493",
          0
         ],
         "destination": [
          "obj-494",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-494",
          0
         ],
         "destination": [
          "obj-495",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-488",
          4
         ],
         "destination": [
          "obj-496",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-496",
          0
         ],
         "destination": [
          "obj-497",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-497",
          0
         ],
         "destination": [
          "obj-498",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          10
         ],
         "destination": [
          "obj-500",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-500",
          2
         ],
         "destination": [
          "obj-501",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-500",
          1
         ],
         "destination": [
          "obj-501",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-501",
          0
         ],
         "destination": [
          "obj-502",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-502",
          0
         ],
         "destination": [
          "obj-503",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-503",
          0
         ],
         "destination": [
          "obj-504",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-500",
          3
         ],
         "destination": [
          "obj-505",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-505",
          0
         ],
         "destination": [
          "obj-506",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-506",
          0
         ],
         "destination": [
          "obj-507",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-500",
          4
         ],
         "destination": [
          "obj-508",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-508",
          0
         ],
         "destination": [
          "obj-509",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-509",
          0
         ],
         "destination": [
          "obj-510",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-378",
          11
         ],
         "destination": [
          "obj-512",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-512",
          2
         ],
         "destination": [
          "obj-513",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-512",
          1
         ],
         "destination": [
          "obj-513",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-513",
          0
         ],
         "destination": [
          "obj-514",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-514",
          0
         ],
         "destination": [
          "obj-515",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-515",
          0
         ],
         "destination": [
          "obj-516",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-512",
          3
         ],
         "destination": [
          "obj-517",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-517",
          0
         ],
         "destination": [
          "obj-518",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-518",
          0
         ],
         "destination": [
          "obj-519",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-512",
          4
         ],
         "destination": [
          "obj-520",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-520",
          0
         ],
         "destination": [
          "obj-521",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-521",
          0
         ],
         "destination": [
          "obj-522",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-524",
          0
         ],
         "destination": [
          "obj-525",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-6",
          0
         ],
         "destination": [
          "obj-527",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-525",
          0
         ],
         "destination": [
          "obj-527",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-527",
          0
         ],
         "destination": [
          "obj-528",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-528",
          0
         ],
         "destination": [
          "obj-529",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-529",
          0
         ],
         "destination": [
          "obj-530",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-530",
          0
         ],
         "destination": [
          "obj-531",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-6",
          0
         ],
         "destination": [
          "obj-533",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-525",
          1
         ],
         "destination": [
          "obj-533",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-533",
          0
         ],
         "destination": [
          "obj-534",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-534",
          0
         ],
         "destination": [
          "obj-535",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-535",
          0
         ],
         "destination": [
          "obj-536",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-536",
          0
         ],
         "destination": [
          "obj-537",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-6",
          0
         ],
         "destination": [
          "obj-539",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-525",
          2
         ],
         "destination": [
          "obj-539",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-539",
          0
         ],
         "destination": [
          "obj-540",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-540",
          0
         ],
         "destination": [
          "obj-541",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-541",
          0
         ],
         "destination": [
          "obj-542",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-542",
          0
         ],
         "destination": [
          "obj-543",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-6",
          0
         ],
         "destination": [
          "obj-545",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-525",
          3
         ],
         "destination": [
          "obj-545",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-545",
          0
         ],
         "destination": [
          "obj-546",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-546",
          0
         ],
         "destination": [
          "obj-547",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-547",
          0
         ],
         "destination": [
          "obj-548",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-548",
          0
         ],
         "destination": [
          "obj-549",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-6",
          0
         ],
         "destination": [
          "obj-551",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-525",
          4
         ],
         "destination": [
          "obj-551",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-551",
          0
         ],
         "destination": [
          "obj-552",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-552",
          0
         ],
         "destination": [
          "obj-553",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-553",
          0
         ],
         "destination": [
          "obj-554",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-554",
          0
         ],
         "destination": [
          "obj-555",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-6",
          0
         ],
         "destination": [
          "obj-557",
          1
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-525",
          5
         ],
         "destination": [
          "obj-557",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-557",
          0
         ],
         "destination": [
          "obj-558",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-558",
          0
         ],
         "destination": [
          "obj-559",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-559",
          0
         ],
         "destination": [
          "obj-560",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-560",
          0
         ],
         "destination": [
          "obj-561",
          0
         ]
        }
       }
      ]
     },
     "rnboattrcache": {},
     "rnboversion": "1.4.0",
     "saved_object_attributes": {
      "optimization": "O1",
      "parameter_enable": 0
     },
     "varname": "rnbo~"
    }
   },
   {
    "box": {
     "id": "obj-4",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      220,
      63,
      22.0
     ],
     "text": "midiout"
    }
   },
   {
    "box": {
     "id": "obj-5",
     "maxclass": "comment",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      90,
      220,
      600,
      22.0
     ],
     "text": "<- the rnbo~ MIDI outlet. Double-click midiout to pick a port (e.g. an IAC bus to a DAW)."
    }
   },
   {
    "box": {
     "id": "obj-6",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      300,
      190,
      175,
      22.0
     ],
     "text": "port \"Standing Wave ML\"",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-7",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 8,
     "patching_rect": [
      20,
      260,
      120,
      22.0
     ],
     "text": "midiparse",
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-8",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      295,
      112,
      22.0
     ],
     "text": "print SW-notes"
    }
   },
   {
    "box": {
     "id": "obj-9",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      130,
      295,
      91,
      22.0
     ],
     "text": "print SW-cc"
    }
   },
   {
    "box": {
     "id": "obj-10",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      240,
      295,
      105,
      22.0
     ],
     "text": "print SW-bend"
    }
   },
   {
    "box": {
     "id": "obj-11",
     "maxclass": "comment",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      640,
      40,
      700,
      22.0
     ],
     "text": "TEST MESSAGES in today's format -> this machine's port 1234 (click one; Node need not run)"
    }
   },
   {
    "box": {
     "id": "obj-12",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      640,
      330,
      168,
      22.0
     ],
     "text": "udpsend 127.0.0.1 1234"
    }
   },
   {
    "box": {
     "id": "obj-13",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      640,
      70,
      420,
      22.0
     ],
     "text": "/standing-wave-machine/battery/health 11 60 90 400 64 50 70 30",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-14",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      640,
      100,
      420,
      22.0
     ],
     "text": "/standing-wave-machine/battery/health 21 67 70 800 64 30 40 60",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-15",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      640,
      130,
      420,
      22.0
     ],
     "text": "/standing-wave-machine/battery/movement 12 62 80 1000 90 60 60 40",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-16",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      640,
      160,
      420,
      22.0
     ],
     "text": "/standing-wave-machine/spike 54 72 127 300 64 100 100 20",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-17",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      640,
      190,
      420,
      22.0
     ],
     "text": "/standing-wave-machine/battery/state 11 552.3 1 0.6 0.3 0.2",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "id": "obj-18",
     "maxclass": "message",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      640,
      220,
      420,
      22.0
     ],
     "text": "/standing-wave-machine/choir 64 76 90 25 115 12",
     "outlettype": [
      ""
     ]
    }
   }
  ],
  "lines": [
   {
    "patchline": {
     "source": [
      "obj-2",
      0
     ],
     "destination": [
      "obj-3",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-3",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-6",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-3",
      0
     ],
     "destination": [
      "obj-7",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-7",
      0
     ],
     "destination": [
      "obj-8",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-7",
      2
     ],
     "destination": [
      "obj-9",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-7",
      4
     ],
     "destination": [
      "obj-10",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-13",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-14",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-15",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-16",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-17",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-18",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   }
  ]
 }
}
