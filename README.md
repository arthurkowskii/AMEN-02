# AMEN 02

Synthétiseur numérique autonome en cours de conception. La version de façade en cours est **A2 CONFORT** : 300 × 150 mm, commandes agrandies et espacées, coque imprimée 300 × 150 × 65 mm.

## État actuel

- **Façade** : `design/AMEN-02-A2-Macros.svg`, PDF A3 1:1 `design/AMEN-02-A2-Macros-A3.pdf`, aperçu A4 `design/AMEN-02-A2-Macros-A4.pdf`.
- **Architecture interne et fabrication** : dossier `hardware/AMEN-02-A2/mechanical/` — guide `AMEN-02_Build-Guide.md`, plans `AMEN-02_Internal-Architecture.pdf`, DXF de façade, STL de coque, boutons et capuchons, BOM complémentaire.
- **Électronique** : projet KiCad `hardware/AMEN-02-A2/AMEN-02-A2.kicad_pro`. Le schéma de façade passe l’ERC ; le PCB n’est pas encore implanté ni routé.
- **Rendu 3D** : `AMEN 02.blend` et `design/AMEN-02-A2-Confort-3D.png`. C’est un rendu visuel, pas la référence d’implantation interne.
- **Budget et achats** : [page Notion AMEN 02](https://app.notion.com/p/AMEN-02-43bc9566734180269964e881d4e0f752).
- **Instructions agents** : `AGENTS.md`.

## Prototype interactif

Ouvrir `prototype/index.html` dans Chrome ou Edge pour jouer avec la façade interactive. Maintenir une note avec le bouton prévu sous la façade ou jouer au clavier AZERTY. Le prototype utilise Web Audio en mode monophonique ; la modélisation sonore et l’entrée MIDI matérielle restent expérimentales et à vérifier.

Le dossier `reference/` contient les notes de conception historiques (façade 0.5 et ancienne architecture) ; elles ne remplacent pas les fichiers A2 CONFORT ci-dessus.
