import json, os
base = os.path.expanduser('~/workspace/acceptance-testing-2027-01-01/criteria')
os.makedirs(base, exist_ok=True)
tools = {
 'tear': ['mono legato slide no click','accent louder brighter','sub clean undriven','128 presets load non-silent','beat import tempo key correction','record 1/2/4 bars wav midi bar-exact','no wrong notes pads','phone sticky record'],
 'choir': ['cathedral arches graphic','epic-choir CC BY credit exact','samples lazy load part vowel','formant fallback before samples','own vocal becomes choir','beat strip no wrong notes record export'],
 'paper': ['live parity inventory','synth vocoder switch state preserved','chord key pitch bend arrow presets','crush clean true bypass','129 presets load','ink-drop generative graphic','version string present'],
 'timber-forest': ['timber rings generative','forest canopy generative','material morph no zipper','beat strip record export','phone laptop parity'],
 'thread-steps-turbulence': ['thread ring stability extremes','steps sequency sine morph','turbulence drive iterates no dc lock','oversampling alias threshold','beat record export'],
 'stone-hide': ['kits unchanged blend zero','fdtd strike spectrum changes','gel paste persists','128 patterns odd metres exact','record export'],
 'effects': ['shift hz accuracy','diffuse bounded','space velvet density','chaos routings bounded','bypass null loudness matched'],
 'utility-panels': ['tiles transient preserved','magnet hysteresis history','throat formant no pitch shift','place itd measured','macros first bypass null'],
 'bus-panels': ['bloom harmonics rise level','pocket coherence no drift','peel rebuild null','unmix order sign locked','bypass null ceiling'],
 'scissors-sheet': ['chop slices export','stretch keeps pitch','sheet chain take-away','live mutes captured editable','stems aligned'],
 'daw-exports': ['canonical session round-trip','universal stems midi bundle','reaper rpp relative paths','dawproject cubase studio one bitwig','ableton als beta full lite','logic pro tools aaf midi stems','fl stems midi no native claim','manifest loss report','real daw opening evidence','dan phone to daw in time'],
 'website': ['mission five seconds','workflow demo midi export','rare hero','downloads real files','beta unproven uncleared copy','links 200'],
 'ident': ['seven variants render','durations aspect correct','captions alt filenames','coverr credit visible','safe zones','iphone share'],
 'draft-dep-parked': ['draft polish bypass null','dep guide vocal off stage start','offline stage playback','iphone one song proof'],
}
for tool, cs in tools.items():
    data = {'tool': tool, 'date': '2027-01-01', 'criteria': [
        {'id': f"{tool}-{i+1:02d}", 'statement': c,
         'severity': 'blocker' if i < 3 else 'major',
         'status': 'not-run', 'evidence': None} for i, c in enumerate(cs)]}
    with open(f'{base}/{tool}.json', 'w') as f:
        json.dump(data, f, indent=2)
print(len(tools), 'criteria files')
