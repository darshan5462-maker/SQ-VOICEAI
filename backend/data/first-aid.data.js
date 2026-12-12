/* ═══════════════════════════════════════════════════════════════════════
   FIRST-AID SURVIVAL INSTRUCTIONS PER SYMPTOM TYPE
═══════════════════════════════════════════════════════════════════════ */

function getFirstAidInstructions(symptoms) {
  const s = (symptoms || '').toLowerCase();

  if (s.includes('heart attack') || s.includes('chest pain') || s.includes('chest tightness')) {
    return {
      condition: 'Possible Heart Attack',
      steps: [
        'Have the person sit or lie down in a comfortable position — do NOT let them walk around',
        'Loosen tight clothing around neck, chest and waist immediately',
        'If the person is conscious and not allergic, give ONE aspirin (325mg) to chew slowly',
        'If the person becomes unconscious and stops breathing, begin CPR: 30 chest compressions + 2 rescue breaths',
        'Keep them calm and still — panic increases oxygen demand on the heart',
        'Do NOT give food or water',
        'Stay on the line with 108 — follow their instructions exactly',
      ],
      do_not: ['Do NOT leave them alone', 'Do NOT let them drive', 'Do NOT give aspirin if allergic'],
    };
  }

  if (s.includes('stroke') || s.includes('paralysis') || s.includes('sudden vision') || s.includes('face drooping')) {
    return {
      condition: 'Possible Stroke — Use FAST Test',
      steps: [
        'FAST: Face drooping? Arm weakness? Speech difficulty? Time to call 108 NOW',
        'Lay the person down with head and shoulders slightly raised',
        'Do NOT give any food, water or medication — they may choke',
        'If unconscious but breathing, turn to recovery position (on their side)',
        'Note the EXACT TIME symptoms started — doctors need this for treatment',
        'Keep them calm, warm and still until ambulance arrives',
        'Do NOT give aspirin — stroke may be caused by bleeding',
      ],
      do_not: ['Do NOT give aspirin', 'Do NOT give anything to eat/drink', 'Do NOT leave them alone'],
    };
  }

  if (s.includes('breathing') || s.includes('cannot breathe') || s.includes('asthma') || s.includes('choking')) {
    return {
      condition: 'Breathing Emergency',
      steps: [
        'Sit the person upright — leaning slightly forward helps open airways',
        'Loosen any tight clothing around throat and chest immediately',
        'If they have an inhaler (asthma), help them use it now',
        'If choking on an object: give 5 firm back blows between shoulder blades',
        'If back blows fail: perform Heimlich maneuver — 5 abdominal thrusts',
        'If person becomes unconscious: begin CPR immediately',
        'Keep environment calm — panic worsens breathing difficulty',
      ],
      do_not: ['Do NOT tilt head back if choking', 'Do NOT give water', 'Do NOT leave alone'],
    };
  }

  if (s.includes('bleeding') || s.includes('blood') || s.includes('wound') || s.includes('cut')) {
    return {
      condition: 'Severe Bleeding',
      steps: [
        'Apply firm direct pressure on the wound using a clean cloth or clothing',
        'Do NOT remove the cloth even if soaked — add more cloth on top and keep pressing',
        'Elevate the injured limb above heart level if possible',
        'If an object is embedded in the wound, do NOT remove it — press around it',
        'Keep the person lying down and warm — prevents shock',
        'If bleeding from limb and uncontrolled: apply a tourniquet 5cm above wound as last resort',
        'Monitor for shock: pale skin, rapid breathing, confusion — lay flat and raise legs',
      ],
      do_not: ['Do NOT remove embedded objects', 'Do NOT use a tourniquet unless bleeding is life-threatening'],
    };
  }

  if (s.includes('unconscious') || s.includes('collapsed') || s.includes('fainted') || s.includes('seizure') || s.includes('fits')) {
    return {
      condition: 'Unconscious / Seizure',
      steps: [
        'Check if breathing: look, listen, feel for breath for 10 seconds',
        'If breathing: place in recovery position — on their side to prevent choking',
        'If NOT breathing: begin CPR immediately — 30 hard fast compressions then 2 breaths',
        'For seizure: clear the area of hard objects, do NOT restrain the person',
        'Place something soft under their head during seizure',
        'After seizure stops: turn to recovery position and check breathing',
        'Time the seizure — if over 5 minutes, this is life-threatening',
      ],
      do_not: ['Do NOT put anything in mouth during seizure', 'Do NOT restrain during seizure', 'Do NOT leave alone'],
    };
  }

  if (s.includes('burn') || s.includes('fire') || s.includes('scalding')) {
    return {
      condition: 'Burns',
      steps: [
        'Cool the burn with cool (NOT cold/iced) running water for minimum 20 minutes',
        'Remove jewellery and clothing near the burn — but NOT if stuck to skin',
        'Cover loosely with a clean non-fluffy material like cling wrap or clean plastic bag',
        'Keep the person warm — burns cause heat loss and shock',
        'Do NOT apply butter, toothpaste, oil or any cream to the burn',
        'For large burns or burns on face/hands/genitals: always treat as emergency',
      ],
      do_not: ['Do NOT use ice or cold water', 'Do NOT apply creams or butter', 'Do NOT burst blisters'],
    };
  }

  if (s.includes('poison') || s.includes('overdose') || s.includes('swallowed')) {
    return {
      condition: 'Poisoning / Overdose',
      steps: [
        'Do NOT induce vomiting — this can cause more damage for many substances',
        'If person is conscious: keep them awake and talking',
        'Save any container, tablet box or substance for doctors to identify',
        'If person vomits spontaneously: turn to recovery position to prevent choking',
        'Call 108 immediately and tell them exactly what was taken and when',
        'Karnataka Poison Control: 080-26662150',
      ],
      do_not: ['Do NOT induce vomiting', 'Do NOT give milk or water without medical advice'],
    };
  }

  return {
    condition: 'Medical Emergency',
    steps: [
      'Keep the person calm and still — do not move them unless in immediate danger',
      'Loosen any tight clothing around neck, chest and waist',
      'If unconscious and breathing: place in recovery position on their side',
      'If not breathing: begin CPR — 30 chest compressions + 2 rescue breaths',
      'Keep them warm using a blanket or jacket',
      'Do not give food or water',
      'Stay with them and keep talking calmly until help arrives',
    ],
    do_not: ['Do NOT leave alone', 'Do NOT move unless in danger', 'Do NOT give food or water'],
  };
}

module.exports = { getFirstAidInstructions };
