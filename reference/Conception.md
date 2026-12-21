# AMEN 02 · Référence de conception 0.5

« AMEN 02 » reste un nom de travail. Cette fiche remplace les propositions contradictoires de la conversation. Les décisions d’Arthur, les hypothèses pour le prototype et les points ouverts ont des statuts distincts. Un rendu ne valide ni une cote ni une commande.

## Intention musicale retenue

Partir d’une basse chaude, simple à régler à la main. Pouvoir la transformer en son expérimental en branchant des modulations sans charger un autre preset. Le [Grandmother](https://back.moogmusic.com/sites/default/files/2018-08/Grandmother_Manual.pdf) est la référence de jeu et de caractère sonore. Le [Terrain](https://conductivelabs.com/pages/terrain-synth-virtual-tour) inspire la relation entre écran et encodeurs. La synthèse Terrain reste facultative.

## Instrument et façade

| Sujet | Direction retenue |
|---|---|
| Format | Synthétiseur autonome de bureau, sans clavier ni ordinateur externe. Contrôle MIDI, notamment depuis l’AMEN 01. |
| Moteur | Synthèse et traitements numériques. Raspberry Pi 4 B déjà disponible pour le prototype. |
| Connexions | USB MIDI hôte et MIDI DIN visés. Interface CV/Gate retirée du périmètre de cette version. L’entrée audio n’est pas prioritaire. |
| Objet | [Façade 0.5](../design/AMEN-02-Face-v05.png), coque imprimée en 3D, ivoire, écran vert façon oscilloscope, leviers métalliques. Grand écran non tactile pour l’observation des signaux, des valeurs et du routage. |
| Jeu | Commandes directes pour le caractère de la basse. Section SUB avec Knock et durée de chute. Section FX polyvalente. |
| Rappel des sons | Chaque levier conserve la valeur mémorisée dans le preset jusqu’au premier changement physique de position. Aucune LED d’état dédiée aux leviers. L’écran peut afficher la valeur active. |

Les leviers des oscillateurs et du SUB sont disposés en triangle. Le sélecteur PRESET est rotatif, immédiatement à gauche du MASTER. Il est distinct des six encodeurs sous l’écran. Le chargement par pression reste à valider.

## Vocabulaire de la façade

| Repère | Signification physique |
|---|---|
| M1 à M16 | Touches de matrice, de gauche à droite puis de haut en bas. M1 est en haut à gauche, M16 en bas à droite. |
| E1 à E6 | Encodeurs poussoirs sous l’écran de gauche à droite. Indiquer « appuyer sur E… » ou « tourner E… ». La fonction courante s’affiche au-dessus. |
| P, S, F | Potentiomètres, interrupteurs et faders. Utiliser le nom sérigraphié tant que la numérotation mécanique reste ouverte. |

Le numéro physique reste stable. « E2 » décrit où agir, le libellé à l’écran décrit ce que fait le geste. L’ancien schéma où M1 désigne LFO 1 est historique.

## Son de référence pour vérifier le routage

Une note doit pouvoir commencer par une attaque métallique et retomber sur une basse stable. Le [SUB de Current](https://manual.minimal.audio/current-manual/sound-engine/sub-oscillator) inspire l’enveloppe rapide de hauteur. L’exposer comme signal utilisable ailleurs est une exigence propre à notre instrument.

| Source | Destination | Rôle |
|---|---|---|
| OSC 2 · Audio | OSC 1 · Entrée FM | Fournit le signal oscillant qui module la fréquence. |
| SUB · Enveloppe Knock | OSC 1 · Profondeur FM | Ouvre brièvement la FM à chaque attaque. |
| SUB · Enveloppe Knock | OSC 1 · Hauteur | Autre expérience, une chute de hauteur directe. Ne fait pas partie des deux liaisons précédentes. |

Pour isoler l’attaque, régler la profondeur FM de base à zéro et garder un niveau non nul sur la liaison audio. Après la chute de Knock, la profondeur revient à zéro. Couper la liaison Knock doit faire disparaître l’attaque FM. Le signal du SUB et son enveloppe sont distincts. Prévoir de pouvoir utiliser l’enveloppe même si le niveau audio du SUB est nul. Aucun potentiomètre FM dédié n’est supposé.

## Matrice · décision d’Arthur

**Une touche M correspond à un emplacement de câble virtuel. Une touche libre est éteinte. Une touche occupée reste allumée.** Appuyer sur une touche occupée ouvre immédiatement son câble pour l’éditer, sans modifier le son. Cette décision remplace l’affectation des touches aux modules. La façade garde les seuls repères M1 à M16.

[Schéma de la matrice et des encodeurs](../design/AMEN-02-Cables.png)

### Règles proposées pour le prototype

Chaque preset conserve ses emplacements. Supprimer M1 laisse M2 à sa place. Un câble coupé reste occupé et faiblement éclairé. L’écran affiche son état et le numéro du câble sélectionné. Une intensité nulle ne libère jamais une touche. Le premier essai prévoit 16 emplacements directement accessibles, sans banque ni changement de mode.

| Situation | Geste et résultat |
|---|---|
| Créer | Appuyer sur une touche éteinte. Tourner E1 pour parcourir les sorties nommées par module et signal, puis appuyer pour choisir. Tourner E2 pour parcourir les destinations compatibles puis appuyer pour valider. La touche s’allume et la quantité démarre à zéro. Tourner E3 pour doser. |
| Annuler | Avant validation, appuyer sur E6 pour quitter sans occuper la touche. |
| Modifier | Appuyer sur la touche du câble. Tourner E3 pour régler immédiatement son intensité. E4, E5 et E6 règlent le décalage, la courbe et le lissage lorsque ces paramètres sont applicables. |
| Recâbler | Tourner E1 ou E2 pour parcourir les choix sans changer le son. Appuyer sur l’encodeur concerné pour confirmer ou sur E6 pour annuler. Ne proposer que des choix compatibles avec l’autre extrémité. |
| Comparer | Dans la fiche du câble, appuyer sur E3 pour couper ou réactiver la liaison en conservant ses réglages. |
| Supprimer | Dans la fiche, maintenir E6, puis confirmer par pression sur E3. Une pression brève sur E6 annule la demande. |
| Revenir | Dans la fiche, appuyer brièvement sur E6 pour retrouver la vue précédente. Appuyer sur une autre touche occupée passe directement à sa fiche. |

### Vérification sur papier

Dans le preset d’exemple, M1 relie OSC 2 Audio à l’entrée FM d’OSC 1. M2 relie SUB Knock à la profondeur FM d’OSC 1. M3 à M16 sont libres. Appuyer sur M2 puis tourner E3 doit changer l’intensité de l’attaque sans modifier M1. Appuyer sur E3 doit couper uniquement M2. Après réactivation, sauvegarder et rappeler le preset doit restituer les deux emplacements et leurs réglages. Supprimer M1 doit éteindre uniquement M1. M2 reste accessible et allumé même si le modulateur audio manque.

## À valider avant de figer le matériel

Le gabarit imprimable 0.3 est antérieur à ces changements. La façade 0.5 conserve le format de 376 × 220 mm hors poignée. Les sections FILTER, LFO et FX partagent les mêmes bords à 268 et 366 mm du bord gauche. Le cutoff mesure 30 mm de diamètre. Le bandeau supérieur ne comporte plus de prises CV. La matrice conserve ses 16 câbles virtuels.

Les dimensions de travail sont une zone d’affichage de 122 × 69 mm, des encodeurs espacés de 20 mm et huit faders de course 60 mm sur un pas de 14 mm. Le choix des composants, les dégagements mécaniques, les sélecteurs de moteurs et les commandes de presets restent à valider avant perçage. Les anciens rendus contiennent des légendes approximatives.

Le prototype sonore privilégie deux oscillateurs virtuels analogiques, un mixer saturable, un filtre inspiré du ladder, deux enveloppes, le SUB et les FX. La polyphonie, le nombre de liaisons, les boucles autorisées, la latence et la charge du Pi 4 se mesureront sur matériel. Les modulations audio demandent un traitement distinct des commandes lentes. Le choix du système, du convertisseur audio et d’un éventuel microcontrôleur de façade reste ouvert.

Pour toute évolution, nommer la décision concernée et le problème observé avant de proposer un changement. Conserver les repères physiques et vérifier le parcours de création, de recherche et d’édition du patch Knock.
