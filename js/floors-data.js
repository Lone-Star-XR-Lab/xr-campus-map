/* ===========================================================
   FLOOR DATA

   To swap in new map images later: just replace the files at
   assets/floor1.jpg / assets/floor2.jpg (same filenames).
   No code changes needed unless the legend contents change too
   -- if they do, edit the `sections` below.

   Each legend item is [number, label, fracX, fracY] -- fracX/fracY
   are the marker's position as a fraction (0-1) of the map image's
   width/height, used to pan/zoom the map when the legend item is
   clicked. These were measured against the current placeholder
   images; if the replacement high-quality map has a different
   layout or crop, these will need re-measuring (drop the new image
   in, then re-check a few markers -- see AGENTS.md).
   =========================================================== */
const FLOORS = {
  1: {
    label: '1st Floor',
    image: 'assets/floor1.jpg',
    icons: [
      ['C', 'Classrooms'],
      ['P', 'Parking'],
      ['$', 'ATM'],
      ['☕', 'Food and Drink'],
      ['V', 'Vending Machine'],
      ['\u{1F6BB}', 'Restroom'],
      ['L', 'Locker Room'],
      ['↑', 'Stairs'],
      ['E', 'Elevator'],
      ['♿', 'Seating Area'],
      ['┄', 'Hall Continues'],
      ['▬', 'Stage']
    ],
    sections: [
      { title: 'North Hall', color: '#c0392b', rooms: 'Rooms N100 - N110', items: [
        [1, 'Rock Climbing Wall', 0.4447, 0.3541],
        [2, 'N103 Multipurpose Room', 0.4718, 0.4865]
      ]},
      { title: 'Commons', color: '#c0245e', items: [
        [3, 'Cashier, C120', 0.5343, 0.5140],
        [4, 'Academic Advising, C100', 0.5383, 0.6249]
      ]},
      { title: 'East Hall', color: '#2f6fed', rooms: 'Rooms E100 - E183', items: [
        [5, 'Business Office, E105', 0.5837, 0.5140],
        [6, 'Human Resources / Payroll, E105', 0.5964, 0.5140],
        [7, 'VP Administrative Services, E105', 0.6091, 0.5140],
        [8, 'Teaching Theater, E100', 0.5873, 0.5524],
        [9, 'CareCenter / Food Pantry, E110C', 0.6501, 0.5442],
        [10, 'Academic Division I, E102', 0.6078, 0.5978],
        [11, 'Campus Police, E104', 0.6466, 0.5978],
        [12, 'Continuing Education, E166', 0.8317, 0.4924],
        [13, 'Academy for Lifelong Learning, E166', 0.8317, 0.5060],
        [14, 'Black Box Theatre, E171', 0.7944, 0.3809],
        [15, 'Art Gallery, E169', 0.8479, 0.3974]
      ]},
      { title: 'South Hall', color: '#e08a00', rooms: 'Rooms S102 - S175', items: [
        [16, 'Financial Aid, S114', 0.4611, 0.6450],
        [17, 'Dean of Student Development, S102B', 0.5279, 0.6334],
        [18, 'VP Student Success, S102', 0.5279, 0.6460],
        [19, 'Disability Services, S104', 0.4871, 0.6612],
        [20, 'Admissions and Recruitment, S105', 0.4877, 0.6856],
        [21, 'Parcel Pending Locker', 0.4619, 0.7055],
        [22, 'College Relations, S175', 0.4215, 0.7663],
        [23, 'Office Services, S150', 0.4784, 0.7591],
        [24, 'Call Center, S162', 0.4611, 0.8249]
      ]},
      { title: 'West Hall', color: '#12786b', rooms: 'Rooms W102 - W135', items: [
        [25, 'Career and Transfer Connections, W103', 0.3547, 0.6075],
        [26, 'Assistive Technology Lab, W104', 0.3335, 0.5642],
        [27, 'Academic Affairs, W131', 0.2618, 0.5642],
        [28, 'Student Success Institute, W132', 0.2618, 0.5511],
        [29, 'TRIO Student Support Services, W126', 0.2540, 0.6006],
        [30, 'TRIO Talent Search, W127', 0.2364, 0.6006]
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
      ['♿', 'Seating Area'],
      ['┄', 'Hall Continues']
    ],
    sections: [
      { title: 'North Hall', color: '#c0392b', rooms: 'Rooms N203 - N225', items: [
        [31, 'Dance / Aerobic Studio, N220', 0.4495, 0.3256],
        [32, 'Indoor Track', 0.5166, 0.3256]
      ]},
      { title: 'Commons', color: '#c0245e', items: [
        [33, 'Speaking Excellence Center, C210', 0.4177, 0.5056],
        [34, 'Science First Center, C211', 0.4766, 0.4917],
        [35, "President's Office, C222", 0.5423, 0.4995],
        [36, 'Vice President of Instruction, C214', 0.5576, 0.5098],
        [37, 'Student Life Office, C223', 0.5624, 0.5473]
      ]},
      { title: 'East Hall', color: '#2f6fed', rooms: 'Rooms E201 - E271', items: [
        [38, 'XR Lab', 0.7378, 0.5436],
        [39, 'Office of Strategy and Innovation, E271', 0.6957, 0.5081],
        [40, 'Research and Innovation Center, E253', 0.7871, 0.5409],
        [41, 'Multimedia Services, E254', 0.8025, 0.5296],
        [42, 'Resource Center for Veterans (Bunker), E257', 0.8386, 0.4977],
        [43, 'Teaching Lab, E259', 0.8506, 0.4910]
      ]},
      { title: 'South Hall', color: '#e08a00', rooms: 'Rooms S201 - S279', items: [
        [44, 'Student Life Center, S212', 0.4687, 0.6435],
        [45, 'Student Life Lounge, S202', 0.4903, 0.6435],
        [46, 'Model UN / International Education Center, S204', 0.5227, 0.6512],
        [47, 'Office of Technology Services, S209', 0.4687, 0.6710],
        [48, 'Multi Language Classroom, S205', 0.4805, 0.6933],
        [49, 'Honors and Phi Theta Kappa, S257', 0.4987, 0.8167],
        [50, 'HIE Student Center, S259', 0.4987, 0.8336]
      ]},
      { title: 'West Hall', color: '#12786b', rooms: 'Rooms W200 - W228', items: [
        [51, 'Workforce Advising, W204', 0.3432, 0.5899],
        [52, 'Lactation Room', 0.2853, 0.5531],
        [53, 'Academic Division II, W219', 0.2520, 0.5868]
      ]},
      { title: 'Library', color: '#7d3c98', items: [
        [54, 'Testing Center, L201', 0.7282, 0.6386],
        [55, 'Tutoring', 0.7390, 0.6985],
        [56, 'Writing Center', 0.7594, 0.6985],
        [57, 'Math Center, L254', 0.7666, 0.6526],
        [58, 'Meditation Room, L256', 0.7714, 0.6197],
        [59, 'Innovation Lab', 0.7053, 0.8167]
      ]}
    ]
  }
};
