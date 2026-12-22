# AMEN 02 — A2 CONFORT · dossier de construction mécanique

Version de travail du 22 décembre 2026. Repère : X = 0 à gauche → 300 à droite vu de la façade ; Y = 0 paroi arrière → 150 bord utilisateur ; Z = 0 façade extérieure → 65 fond du boîtier.

## 1. Enveloppe et fabrication

| Élément | Cote / spécification |
|---|---|
| Enveloppe hors tout | 300 × 150 × 65 mm |
| Coque imprimée | 2 demi-coques, séparation X = 150 mm ; paroi 3 mm ; fond 3 mm ; rayon 6 mm |
| Liaison des demi-coques | 3 queues d’aronde mâles dans le fond (Y = 30 / 75 / 120), jeu 0,30 mm ; collage possible après contrôle |
| Fixation façade | 4 vis M2.5 dans bossages avant aux coins (5,1 ; 5,1), (294,9 ; 5,1), (5,1 ; 144,9), (294,9 ; 144,9) |
| Façade | plaque 3 mm sérigraphiée, découpe selon `AMEN-02-Faceplate-300x150.dxf` |
| Écran | 4 vis M2.5 par ses piquets extérieurs dans la façade : (93,5 ; 11,5), (206,5 ; 11,5), (93,5 ; 79,5), (206,5 ; 79,5) |
| Fenêtre écran | 109 × 65,8 mm centrée (150 ; 45,5), coins R2 ; fenêtre PCB commande 124 × 79 mm |
| Ventilation | ventilateur 40 × 40 × 10 mm 5 V en paroi droite, axe (Y = 120 ; Z = 34) ; fente Ø 38 mm ; 4 trous de fixation sur 32 × 32 mm |
| Admission d’air | 6 lumières 36 × 3,6 mm en paroi gauche, Z = 16 à 56 mm |
| Profondeur libre réelle | 20 mm entre le dessus des connecteurs DAC+ et le fond, avant câbles |

## 2. Empilage électrique et profondeurs

| Élément | Position Z | Remarque |
|---|---:|---|
| Façade sérigraphiée | 0 à 3 mm | plaque usinée séparément |
| PCB commande | face composants vers façade à Z = 10 mm | 7 mm entre paroi arrière de façade et PCB : corps encodeurs ≈ 6,5 mm, entretoise/filetage M7 |
| Écran Waveshare 18396 | 3 à ≈17,7 mm | 121 × 76 mm, module centré X = 150 / Y = 45,5 |
| Pi 4 B | PCB à ≈17,7–19,3 mm | monté sur les entretoises arrière de l’écran, **tourné de 180°** pour dégager la paroi arrière |
| HAT DAC+ | PCB à ≈28,3–29,9 mm | 4 entretoises M2.5 de 9 mm sur le GPIO du Pi |
| Connecteurs DAC+/Pi | jusqu’à ≈42 mm | câblage vers paroi arrière ; volume libre jusqu’à Z = 62 mm |

Le Pi 4 B occupe après rotation l’enveloppe X = 97,5 à 182,5 mm et Y = 17,5 à 73,5 mm. Ses ports I/O et ceux du DAC+ regardent vers l’avant du boîtier (Y croissant), dans l’espace libre derrière la rangée de commandes. Cela évite qu’un jack RCA ou un connecteur USB-C bute contre la paroi arrière. La nappe DSI de 50 mm fournie peut devenir trop courte avec la rotation : prévoir une FFC 15 broches pas 1,0 mm, contacts opposés, 150 mm.

La carte de commande est suspendue à la façade par les 16 bagues filetées M7 (13 encodeurs + 3 potentiomètres) et leurs écrous. Elle possède une fenêtre de 124 × 79 mm autour de l’écran et des encoches d’angle de rayon 4,2 mm pour les 4 bossages M2.5 de la façade. Les 12 boutons sont des poussoirs KRS0610 à 7 mm sous le PCB, affleurant la face arrière de la façade ; leurs capuchons imprimés traversent un trou Ø 6,4 mm par une tige et reposent sur la façade.

## 3. Panneau arrière

Paroi Y = 0 à 3 mm, axe commun Z = 34 mm.

| Fonction | X (mm) | Découpe | Pièce / câblage |
|---|---:|---|---|
| Alimentation USB-C | 52 | encoche 10 × 5 mm + 2 trous Ø 2,7 à X = 39,5 et 64,5 | rallonge panneau USB-C 5 A 20 cm, extrémité interne coudée vers le Pi |
| Main out | 82 | Ø 10,4 mm | jack 6,35 mm TRS stéréo panneau type Rean NYS230, câblé aux sorties L/R du DAC+ (100 Ω série par voie) |
| Casque | 200 | Ø 8,4 mm | embase 3,5 mm TRS M8 type PJ3410 |
| MIDI IN | 220 | Ø 8,4 mm | embase 3,5 mm TRS Type A ; H11L1 sur plaquette I/O |
| MIDI OUT | 240 | Ø 8,4 mm | embase 3,5 mm TRS Type A ; buffer 74HCT125 en 5 V |
| Clock IN | 260 | Ø 8,4 mm | embase 3,5 mm ; entrée impulsion 5 V protégée vers GPIO17 |
| Clock OUT | 280 | Ø 8,4 mm | embase 3,5 mm ; sortie 5 V tamponnée depuis GPIO12 |

## 4. Interconnexions électriques

- **Pico H** : façade USB vers un port USB-A du Pi 4 (câble court micro-USB/USB-A).
- **Écran** : DSI vers le Pi ; tactile I2C sur le connecteur dédié du module.
- **MIDI IN** : UART du Pi GPIO15 (pin 10), optocoupleur H11L1 alimenté 3,3 V, 220 Ω dans la boucle, 1N4148 antiparallèle, sortie collecteur ouvert avec 4,7 kΩ vers 3,3 V. TRS Type A : pointe = pin 5, bague = pin 4, manchon = masse isolée du récepteur (100 nF éventuel).
- **MIDI OUT** : GPIO14 (pin 8) → entrée TTL du 74HCT125 alimenté en 5 V → 220 Ω vers la pointe ; +5 V par 220 Ω vers la bague ; manchon à GND. TRS Type A.
- **Clock IN** : 4,7 kΩ série, diode BAT54S ou zener 3,3 V THT en protection, 100 nF, 100 kΩ de rappel ; GPIO17 (pin 11). Impulsion 5 V, largeur ≥ 2 ms.
- **Clock OUT** : second canal du 74HCT125 (5 V), 1 kΩ série ; GPIO12 (pin 32). PWM ou timer logiciel.
- **Audio** : DAC+ vers jack 6,35 mm TRS par paires torsadées courtes ; 100 Ω en série sur L et R ; masse audio commune uniquement au niveau du DAC+. Casque : câble blindé 3 fils depuis le jack 3,5 mm du DAC+ vers l’embase panneau.
- **Alimentation** : bloc 5,1 V / 3 A USB-C, aucune alimentation 5 V injectée sur les GPIO du Pi. Désactiver Bluetooth et la console série pour libérer UART0 (GPIO14/15).

## 5. Impression 3D

Matériau conseillé pour la V1 : **PETG gris anthracite ou noir mat**. Le PLA est trop limite près du Pi et du DAC ; l’ASA est une bonne alternative si l’on veut une meilleure tenue thermique, au prix d’une impression plus exigeante. La Centauri Carbon 2 (256 × 256 × 256 mm) imprime chaque demi-coque séparément : plateau 150 × 150 mm, hauteur 62 mm, disposition paroi du fond sur le plateau et ouvrir vers le haut (rotation 180° autour de X dans le slicer).

Réglages de départ PETG, buse 0,4 mm : couche 0,20 mm, 7 périmètres (parois de 3 mm pleines), 5 couches dessus/dessous, 20–25 % gyroid, 250–255 °C, lit 70 °C, refroidissement 20–40 %, vitesse extérieure 45–60 mm/s. Activer des supports en arbre uniquement dans les ouvertures circulaires des parois (dessus des perçages et du ventilateur) ; les queues d’aronde sont imprimées dans le fond sans support. Ébavurer les perçages et vérifier les ajustements sur chute avant collage.

## 6. Ordre de montage

1. Imprimer les deux demi-coques, ébavurer, assembler les queues d’aronde et coller seulement après contrôle de l’équerrage et des perçages.
2. Visser les entretoises M2.5 sur l’écran ; retourner le Pi de 180°, le visser sur les entretoises ; monter le HAT DAC+ avec ses entretoises de 9 mm. Brancher la nappe DSI et vérifier son pliage sans pincer les pistes.
3. Monter les 16 commandes rotatives et les 12 poussoirs sur le PCB commande, puis fixer l’ensemble à la façade par les écrous M7. Mettre les capuchons de boutons et les boutons rotatifs en place.
4. Câbler la plaquette I/O (80 × 50 mm) et les embases arrière ; la plaquette se fixe sur les quatre bossages du fond (entraxes 72 × 42 mm, vis M2.5).
5. Visser la façade sur la coque par les 4 vis M2.5 ; monter le ventilateur 40 mm dans la paroi droite (vis M3 × 16 et écrous côté intérieur).
6. Tester la continuité et l’alimentation hors charge, ventiler, puis procéder à la mise sous tension.

## 7. Contrôles obligatoires à réception

Les cotes des clones EC11 et RK097 achetés chez AliExpress ne sont pas garanties par un plan constructeur. Avant de percer la façade définitive ou de commander le PCB, mesurer sur un exemplaire : hauteur de corps, longueur de filetage M7, longueur d’axe, position du méplat, longueur des pattes de maintien. Vérifier également la profondeur réelle du HAT DAC+ avec ses prises, la longueur du câble FFC retenu et l’entraxe à 25 mm de la rallonge USB-C. Si un écart dépasse 0,5 mm, corriger les paramètres avant fabrication ; seules les deux demi-coques imprimées sont prévues comme pièces d’essai.

## 8. Dossier de pièces

- `AMEN-02_shell_left.stl` : demi-coque gauche avec queues d’aronde, perçage USB-C, MAIN OUT et fentes d’aération.
- `AMEN-02_shell_right.stl` : demi-coque droite avec encoches d’aronde, 5 × embases 3,5 mm, ventilateur et bossages plaquette I/O.
- `knob_D18_H15.stl` : 2 boutons rotatifs (RES, PRESET) — perçage D 6 mm, vis M3 de blocage.
- `knob_D20_H15.stl` : 10 boutons rotatifs (CUTOFF, VOLUME, E1–E8).
- `knob_D22_H15.stl` : 4 boutons MACROS M1–M4.
- `button-cap-15x14.stl` : 12 capuchons de touches (tige Ø 5 mm). Les pictogrammes sont à reporter par sérigraphie/UV ou étiquettes sur les capuchons ; ne pas imprimer les capuchons avant métré des tiges et de la course réelle.
- `AMEN-02-Faceplate-300x150.dxf` : contour, fenêtre écran et perçages de la façade à usiner.
- `AMEN-02_Internal-Architecture.pdf` : plan 1:1 sur A3, implantation interne, panneau arrière et coupe de profondeur.
- `AMEN-02_BOM-Additions.csv` : fournitures complémentaires à commander.
