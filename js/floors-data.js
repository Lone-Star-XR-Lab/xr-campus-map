/* ===========================================================
   FLOOR DATA

   To swap in new map images later: just replace the files at
   assets/floor1.jpg / assets/floor2.jpg (same filenames).
   No code changes needed unless the legend contents change too
   -- if they do, edit the `sections` below.

   Each legend item is [number, label, fracX, fracY] -- fracX/fracY
   are the marker's position as a fraction (0-1) of the map image's
   width/height, used to pan/zoom the map when the legend item is
   clicked. "Campus Places" are the big labeled places on the map that
   have no number; they use a star, plus an optional fifth value
   [left, top, right, bottom] (same 0-1 fractions) covering the place's
   name label, so tapping the name works as well as tapping its dot.
   Both floors were re-measured against the 2026 map images
   (Aug 2026) and their room directories updated to match: Floor 1's
   #16/#20 swapped labels and West Hall dropped from 6 rooms to 4
   (now 1-28 total); Floor 2 now starts numbering at 29 (was 31) and
   runs through 57 (was 59), following straight on from Floor 1's
   renumbering. If a map image is replaced again, these will need
   re-measuring (drop the new image in, then re-check a few markers
   -- see AGENTS.md).
   =========================================================== */

// Other words people type in the search box -> the word used in the data.
// Lowercase, one word each.
const SEARCH_ALIASES = {
  bathroom: 'restroom', bathrooms: 'restroom', restrooms: 'restroom', toilet: 'restroom',
  theater: 'theatre', theatre: 'theater',
  gym: 'fitness', vet: 'veterinary', veteran: 'veterans',
  cafe: 'food', cafeteria: 'food', coffee: 'food',
  advisor: 'advising', adviser: 'advising', counselor: 'advising',
  cop: 'police', security: 'police',
  ada: 'disability', accommodations: 'disability',
  it: 'technology', tutor: 'tutoring', nursing: 'lactation'
};

const FLOORS = {
  1: {
    label: '1st Floor',
    image: 'assets/floor1.jpg',
    icons: [
      ['C', 'Classrooms'],
      ['P', 'Parking'],
      ['$', 'ATM'],
      ['\u{1F374}', 'Food and Drink'],
      ['V', 'Vending Machine'],
      ['\u{1F6BB}', 'Restroom'],
      ['L', 'Locker Room'],
      ['↑', 'Stairs'],
      ['E', 'Elevator'],
      ['\u{1FA91}', 'Seating Area'],
      ['┄', 'Hall Continues'],
      ['▬', 'Stage']
    ],
    sections: [
      { title: 'Campus Places', color: '#3d5f8c', items: [
        ['★', 'Book Store', 0.6908, 0.5458, [0.6357, 0.4579, 0.6949, 0.4904]],
        ['★', 'Public Library', 0.7204, 0.7257, [0.6594, 0.7147, 0.7826, 0.7363]],
        ['★', 'Fitness Center', 0.4893, 0.3429, [0.3519, 0.2917, 0.4722, 0.3132]],
        ['★', 'Performing Arts Center', 0.9449, 0.5929, [0.8199, 0.6140, 0.9236, 0.6479]],
        ['★', 'Beckendorf Conference Center', 0.8886, 0.3901, [0.7186, 0.3054, 0.8738, 0.3356]],
        ['★', 'Veterinary Technology Building', 0.3904, 0.0668, [0.4313, 0.0197, 0.5972, 0.0508]]
      ]},
      { title: 'North Hall', color: '#c0392b', rooms: 'Rooms N100 - N110', items: [
        [1, 'Rock Climbing Wall', 0.4443, 0.3491],
        [2, 'N103 Multipurpose Room', 0.4773, 0.4803]
      ]},
      { title: 'Commons', color: '#c0245e', items: [
        [3, 'Cashier, C120', 0.5384, 0.5112],
        [4, 'Academic Advising, C100', 0.4796, 0.6121]
      ]},
      { title: 'East Hall', color: '#2f6fed', rooms: 'Rooms E100 - E183', items: [
        [5, 'Business Office, E105', 0.5863, 0.5112],
        [6, 'Human Resources / Payroll, E105', 0.6031, 0.5112],
        [7, 'VP Administrative Services, E105', 0.6216, 0.5112],
        [8, 'Teaching Theater, E100', 0.5965, 0.5515],
        [9, 'CareCenter / Food Pantry, E110C', 0.6627, 0.5424],
        [10, 'Academic Division I, E102', 0.6176, 0.5915],
        [11, 'Campus Police, E104', 0.6510, 0.5915],
        [12, 'Continuing Education, E166', 0.8620, 0.4894],
        [13, 'Academy for Lifelong Learning, E166', 0.8776, 0.4773],
        [14, 'Black Box Theatre, E171', 0.8110, 0.3730],
        [15, 'Art Gallery, E169', 0.8592, 0.3852]
      ]},
      { title: 'South Hall', color: '#e08a00', darkText: true, rooms: 'Rooms S102 - S175', items: [
        [16, 'Admissions and Recruitment, S114', 0.4314, 0.6233],
        [17, 'Dean of Student Development, S102B', 0.5282, 0.6355],
        [18, 'VP Student Success, S102', 0.5282, 0.6479],
        [19, 'Disability Services, S104', 0.4914, 0.6652],
        [20, 'Financial Aid, S107', 0.4671, 0.6918],
        [21, 'Parcel Pending Locker', 0.4647, 0.7197],
        [22, 'College Relations, S175', 0.4239, 0.7773],
        [23, 'Office Services, S150', 0.4804, 0.7673],
        [24, 'Call Center, S162', 0.4753, 0.8715]
      ]},
      { title: 'West Hall', color: '#12786b', rooms: 'Rooms W102 - W135', items: [
        [25, 'Career and Transfer Connections, W103', 0.3494, 0.5988],
        [26, 'Assistive Technology Lab, W104', 0.3325, 0.5639],
        [27, 'Academic Affairs, W131', 0.2580, 0.5639],
        [28, 'TRIO Student Support Services, W126', 0.2494, 0.5945]
      ]}
    ]
  },
  2: {
    label: '2nd Floor',
    image: 'assets/floor2.jpg',
    icons: [
      ['C', 'Classrooms'],
      ['V', 'Vending Machine'],
      ['\u{1F6BB}', 'Restroom'],
      ['↑', 'Stairs'],
      ['E', 'Elevator'],
      ['\u{1FA91}', 'Seating Area'],
      ['┄', 'Hall Continues']
    ],
    sections: [
      { title: 'Campus Places', color: '#3d5f8c', items: [
        ['★', 'LSC Library', 0.7222, 0.7239, [0.6730, 0.7129, 0.7713, 0.7344]],
        ['★', 'Fitness Center', 0.4899, 0.3379, [0.5148, 0.3466, 0.6339, 0.3677]],
        ['★', 'Performing Arts Center', 0.9437, 0.5884, [0.8193, 0.6099, 0.9224, 0.6433]],
        ['★', 'Veterinary Technology Building', 0.3904, 0.0636, [0.4325, 0.0169, 0.5966, 0.0476]]
      ]},
      { title: 'North Hall', color: '#c0392b', rooms: 'Rooms N203 - N225', items: [
        [29, 'Dance / Aerobic Studio, N220', 0.4522, 0.3158],
        [30, 'Indoor Track', 0.5333, 0.3197]
      ]},
      { title: 'Commons', color: '#c0245e', items: [
        [31, 'Speaking Excellence Center, C210', 0.4129, 0.5015],
        [32, 'Science First Center, C211', 0.4753, 0.4891],
        [33, "President's Office, C222", 0.5424, 0.4970],
        [34, 'Vice President of Instruction, C214', 0.5592, 0.5091],
        [35, 'Student Life Office, C223', 0.5651, 0.5442]
      ]},
      { title: 'East Hall', color: '#2f6fed', rooms: 'Rooms E201 - E271', items: [
        [36, 'XR Lab', 0.7467, 0.5397],
        [37, 'Office of Strategy and Innovation, E271', 0.7035, 0.5045],
        [38, 'Research and Innovation Center, E253', 0.7976, 0.5367],
        [39, 'Multimedia Services, E254', 0.8157, 0.5236],
        [40, 'Resource Center for Veterans (Bunker), E257', 0.8533, 0.4939],
        [41, 'Teaching Lab, E259', 0.8671, 0.4827]
      ]},
      { title: 'South Hall', color: '#e08a00', darkText: true, rooms: 'Rooms S201 - S279', items: [
        [42, 'Student Life Center, S212', 0.4690, 0.6148],
        [43, 'Student Life Lounge, S202', 0.4922, 0.6148],
        [44, 'Model UN / International Education Center, S204', 0.5318, 0.6318],
        [45, 'Office of Technology Services, S209', 0.4690, 0.6436],
        [46, 'Multi Language Classroom, S205', 0.4914, 0.6697],
        [47, 'Honors and Phi Theta Kappa, S257', 0.5353, 0.8279],
        [48, 'HIE Student Center, S259', 0.5353, 0.8430]
      ]},
      { title: 'West Hall', color: '#12786b', rooms: 'Rooms W200 - W228', items: [
        [49, 'Workforce Advising, W204', 0.3286, 0.5882],
        [50, 'Lactation Room', 0.2737, 0.5539],
        [51, 'Academic Division II, W219', 0.2420, 0.5909]
      ]},
      { title: 'Library', color: '#7d3c98', items: [
        [52, 'Testing Center, L201', 0.7345, 0.6388],
        [53, 'Tutoring', 0.7518, 0.6988],
        [54, 'Writing Center', 0.7729, 0.6988],
        [55, 'Math Center, L254', 0.7796, 0.6518],
        [56, 'Meditation Room, L256', 0.7796, 0.6194],
        [57, 'Innovation Lab', 0.7188, 0.8091]
      ]}
    ]
  }
};
