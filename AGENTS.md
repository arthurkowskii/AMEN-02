# AMEN 02 — instructions agents

Projet hybride : synthétiseur numérique autonome, prototype Web Audio statique, conception de façade, électronique KiCad et impression 3D. Travailler en français pour les documents, livrables et échanges ; le code peut garder ses noms anglais.

## Sources de vérité

- **Façade et dimensions actuelles** : `design/AMEN-02-A2-Macros.svg` (A3 420 × 297 mm, façade A2 CONFORT 300 × 150 mm), PDF A3 1:1 et aperçu A4 associés.
- **Architecture interne et fabrication** : `hardware/AMEN-02-A2/mechanical/AMEN-02_Build-Guide.md`, `AMEN-02_Internal-Architecture.pdf`, DXF de façade et STL. C’est cette version qui prime sur les anciennes cotes 264 × 133 / 260 × 129.
- **Électrique** : projet KiCad `hardware/AMEN-02-A2/AMEN-02-A2.kicad_pro` et schéma `.kicad_sch`.
- **Page Notion AMEN 02** : https://app.notion.com/p/AMEN-02-43bc9566734180269964e881d4e0f752 — budget, tableau d’achat, architecture. La mettre à jour quand décisions, prix ou quantités changent.
- `README.md` et `reference/Conception.md` sont historiques (façade 0.5, ancien monophonique) : ne pas s’en servir pour figer une implantation.

## Architecture à ne pas mélanger

- Raspberry Pi 4 B maître (audio, écran DSI, DAC+ en HAT I2S) ; Pico H dédié à la façade par USB.
- 13 encodeurs poussoirs, 3 potentiomètres, 12 boutons, 16 voyants ; lecture par 7 × 74HC165 et pilotage LED par 2 × 74HC595.
- Le Pico est saturé par la façade : MIDI et clock se raccordent au Pi (UART GPIO14/15, clock GPIO17/12), jamais directement au Pico. Aucun GPIO Pi n’est tolérant 5 V.
- PCB de commande A2 implanté et routé sur deux couches (288 × 139 mm, découpe écran ouverte vers l’arrière). Les axes des prises sur panneau sont sur `User.Drawings`. Les 16 voyants restent à valider et à reporter dans le DXF. Revoir découplage, routage et encombrements réels avant fabrication. **Ne jamais produire de Gerbers « prêts à fabriquer » sans transfert, placement, routage et DRC validés**. Le fichier `AMEN 02.blend` est un rendu visuel, pas la référence d’implantation interne.
- Connecteurs arrière figés : USB-C alimentation, MAIN OUT 6,35 mm TRS, casque 3,5 mm, MIDI IN/OUT et CLOCK IN/OUT en 3,5 mm TRS/TS ; coque imprimée 300 × 150 × 65 mm en deux demi-coques pour plateau 256 mm.

## Vérifications et commandes utiles

- KiCad 10.0.8 est dans `C:\Program Files\KiCad\10.0\bin` ; aucun build system ni suite de tests n’existe dans le dépôt.
- Le serveur MCP KiCad s’ouvre avec `kicad_set_project({project_dir, pcb_file?, sch_file?})`, pas `path`. L’IPC peut être indisponible : les outils file-backed fonctionnent, mais ne remplacent pas un DRC/routage réel.
- Exports contrôlables en CLI :
  `kicad-cli sch export netlist --format kicadxml -o <sortie.xml> <projet.kicad_sch>`
  `kicad-cli sch export pdf -o <sortie.pdf> <projet.kicad_sch>`
- Après cosmétique ou modification de propriétés, vérifier ERC + correspondance des broches/netlist ; ne pas supposer qu’un simple rendu visuel suffit.
- Les sorties générées KiCad (`hardware/**/output/`, `.kicad-mcp-backups`, `*.kicad_prl`, locks) sont ignorées par Git ; placer les livrables à conserver ailleurs (ex. `mechanical/`, `design/`).

## Prototype et fichiers

- Prototype autonome sans installation : ouvrir `prototype/index.html` dans Chrome ou Edge. Web Audio monophonique expérimental, sans `package.json`, bundler ni tests. `prototype/grandmother/` contient les modules JS/AudioWorklet ; vérifier manuellement dans le navigateur.
- `rendus/*.wav` et les images de `design/` sont des livrables utilisateur : ne pas les écraser sans demande explicite.
- Pour le rendu Blender, la texture `face.png` est empaquetée dans `AMEN 02.blend` ; ne pas casser ce packing. Les parties imprimables et leurs contrôles de dimensions sont dans `hardware/AMEN-02-A2/mechanical/`.

## Règles de travail

- Ne pas commit ni push sans demande explicite.
- Ne pas inventer de prix, de stock ou de cotes : vérifier les fiches et mettre les statuts « à confirmer » dans la BOM/Notion.
- Avant de figer une pièce imprimée ou une façade définitive, mesurer les clones EC11/RK097 et la profondeur réelle du stack Pi/DAC à réception ; les tolérances et le métré sont des points de blocage connus.
