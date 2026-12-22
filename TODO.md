# TODO — AMEN 02

État au 22 décembre 2026. Cocher les tâches au fur et à mesure ; les sources de vérité restent `design/AMEN-02-A2-Macros.svg`, `hardware/AMEN-02-A2/AMEN-02-A2.kicad_sch` et `hardware/AMEN-02-A2/mechanical/AMEN-02_Build-Guide.md`.

## 0 — À faire avant de figer la fabrication

- [ ] Réceptionner ou emprunter un échantillon d’encodeur EC11 et de potentiomètre RK097 ; mesurer corps, filetage M7, longueur d’axe, méplat et pattes de maintien.
- [ ] Mesurer le stack réel Pi 4 B + HAT DAC+ + connecteurs DAC (hauteur, porte-à-faux, accès aux prises).
- [ ] Vérifier la longueur de nappe DSI nécessaire avec le Pi tourné à 180° ; commander une FFC 15 broches 1 mm contacts opposés de 150 mm si la 50 mm fournie ne suffit pas.
- [ ] Vérifier la rallonge panneau USB-C choisie (entraxe 25 mm, ouverture, courant 5 A) et l’ajuster avant de refaire la demi-coque gauche.
- [ ] Choisir le filament coque (PETG gris anthracite/noir recommandé ; ASA en alternative) et les coloris des boutons.

## 1 — Achats et BOM

- [ ] Commander les composants de façade du tableau Notion : Pico H, écran, DAC+, encodeurs, potentiomètres, boutons, LED, registres, passifs et connecteurs.
- [ ] Commander les fournitures du `AMEN-02_BOM-Additions.csv` : jacks, USB-C panneau, ventilateur, FFC, visserie, plaquette I/O, H11L1, SN74HCT125N, protections et passifs.
- [ ] Confirmer si l’alimentation USB-C 5,1 V / 3 A et la microSD sont déjà disponibles.
- [ ] Reporter les références, prix, frais de port et statuts d’achat dans la page Notion.

## 2 — Impression et ajustement mécanique

- [ ] Imprimer les demi-coques `AMEN-02_shell_left.stl` et `AMEN-02_shell_right.stl` en PETG ; contrôler queues d’aronde, perçages arrière, bossages M2.5, ventilateur et fentes d’aération.
- [ ] Imprimer les boutons rotatifs Ø 18 / 20 / 22 mm et les tiges de boutons ; vérifier l’ajustement sur les axes réels avant impression définitive.
- [ ] Valider le montage à blanc : écran, Pi, HAT, PCB commande, façade et passage des câbles dans les 65 mm.
- [ ] Corriger les STL si une cote réelle diffère de plus de 0,5 mm ; ne pas coller les demi-coques avant ce contrôle.
- [ ] Lancer la fabrication de la façade 3 mm (sérigraphie/UV) à partir du DXF et du visuel validé.

## 3 — PCB commande dans KiCad

- [ ] Ajouter au schéma ou dans une feuille dédiée l’interface I/O : USB-C alimentation, H11L1 MIDI IN, SN74HCT125 MIDI/CLOCK OUT, protection CLOCK IN.
- [ ] Définir le schéma de liaison Pi 4 ↔ Pico H ↔ écran ↔ HAT DAC+ (USB, DSI, I2C tactile, alimentation).
- [x] Adapter le PCB à la coque : 288 × 139 mm, découpe écran ouverte de 124 × 79 mm, angles chanfreinés.
- [x] Placer les 110 empreintes, dont les 28 commandes aux coordonnées du DXF.
- [x] Router la carte de commande et vérifier ERC, DRC et parité schéma–PCB.
- [ ] Valider les 16 positions de LED puis ajouter leurs perçages au DXF.
- [ ] Revoir les retours de masse, les horloges, les vias, les découplages et l’accès aux connecteurs avec les pièces réelles.
- [ ] Générer et archiver un dossier de fabrication PCB uniquement après DRC et revue finale.

## 4 — Interface arrière et assemblage

- [ ] Monter et tester sur plaquette la chaîne MIDI IN/OUT et CLOCK IN/OUT avant intégration.
- [ ] Câbler le MAIN OUT 6,35 mm TRS aux sorties L/R du DAC+ et le casque 3,5 mm en câble blindé.
- [ ] Installer le ventilateur 40 mm et vérifier le flux d’air ainsi que la température du Pi 4 en charge.
- [ ] Assembler la façade, le PCB, l’écran, le Pi et le HAT ; vérifier les hauteurs et l’absence de contrainte sur les axes.
- [ ] Tester la continuité et l’alimentation hors charge avant la première mise sous tension.

## 5 — Logiciel et firmware

- [ ] Écrire le firmware Pico H : lecture des 7 × 74HC165, clics encodeurs, 12 boutons, filtrage/débounces et envoi USB.
- [ ] Écrire le pilotage des 2 × 74HC595 pour les 16 voyants et la commande OE sur GP22.
- [ ] Choisir et tester un moteur audio temps réel sur Pi 4 (latence, charge CPU, sortie DAC+).
- [ ] Porter le prototype Web Audio monophonique vers le moteur autonome : oscillateurs, filtres, enveloppes, délais, presets.
- [ ] Implémenter MIDI IN/OUT et CLOCK IN/OUT sur le Pi (UART0, GPIO17/12), désactiver Bluetooth et la console série.
- [ ] Développer l’interface écran 800 × 480 et les 8 paramètres E1–E8, les modes OSC 1 / OSC 2 / SUB / SAMPLE / FILTER / ENV / MOD / MATRIX / FX / PLAY.
- [ ] Valider la latence et la stabilité audio Pi 4 en fonctionnement avec écran, ventilateur et MIDI actifs.

## 6 — Extension clavier amovible

- [ ] Valider le connecteur 2×10 vertical, le guide de docking sous le bord avant et la hauteur de l’ensemble.
- [ ] Figer le nombre de touches MX, le plan de clavier, les diodes et la matrice passive.
- [ ] Dessiner et imprimer le châssis clavier, le PCB ou la plaque de maintien, puis tester l’emboîtement hors tension.

## 7 — Documentation et jalons

- [ ] Mettre à jour `README.md`, `AGENTS.md`, `design/` et la page Notion à chaque décision de cote, de prix ou de connectique.
- [ ] Créer un commit de jalon après métré, après impression de la coque, après routage PCB et après validation audio.
- [ ] Joindre les photos des pièces imprimées et du montage à blanc au prochain jalon.
