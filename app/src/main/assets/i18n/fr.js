export default {
 name:'Français',loc:'fr-FR',
 // главный экран
 refresh:'Actualiser les taux',settings:'Paramètres',editCur:'Modifier les devises',
 quick:c=>`Montants rapides en ${c} :`,clear:'Effacer le montant',ops:['plus','moins','multiplié par','divisé par','égale'],
 live:t=>`Taux au ${t}`,old:t=>`Hors ligne, taux au ${t}`,fallback:t=>`Hors ligne, taux de secours au ${t}`,manual:'Vos propres taux, sans mise à jour',loading:'Mise à jour des taux…',
 fresh:'Ce sont les taux les plus récents',paused:'En pause : vos propres taux sont activés',resetYes:'Revenir',addRow:'Ajouter un widget',
 author:'Auteur : samveselov sur GitHub',
 // кот
 pet:'Caresser le chat',purr:'ronron ♥',wake:'miaou ?!',
 says:["Zdravstvuyte", "Encore !", "À gauche… voilà !", "Derrière l’oreille !", "Même pas mal", "Où est mon poisson ?", "1 ֏ = 1 ronron", "J’échange, un poisson ?", "Frais : un poisson", "Je travaille, là", "Tope là !", "On mange ?"],night:"Il est tard…",bul:['Blup','Blup toi-même'],pal:"On fait route ensemble",yum:"C’est pas moi.",
 // настройки
 back:'Retour',close:'Fermer',
 gLook:'Apparence',theme:'Thème de couleurs',share:'Partager l’application',shareHint:'Lien, fichier ou code QR',shareBy:[['Envoyer un lien','Vers la dernière version sur GitHub'],['Envoyer le fichier APK','La version que vous avez'],['Afficher un code QR','Pour une personne à côté de vous']],qrNote:'Scannez le code avec l’appareil photo d’un autre téléphone pour obtenir la dernière version.',shareText:'bangarang exchange, un convertisseur de devises avec des widgets et un chat :',mode:'Mode clair ou sombre',modes:['Comme le téléphone','Clair','Sombre'],lang:'Langue',
 gCur:'Devises',curs:'Mes devises',
 gRates:'Taux de change',auto:'Actualiser les taux automatiquement',autoHint:'Si l’option est désactivée, les taux ne changent que lorsque vous appuyez sur ↻',own:'Vos propres taux',ownHint:'Par exemple, ceux de votre bureau de change',ownOn:'Activés, actualisation automatique en pause',
 gWidget:'Widget de l’écran d’accueil',widget:'Widgets',widgetHint:'Et le régler : devises, chat animé',
 gAbout:'À propos',news:'Nouveautés',licenses:'Licences et sources',privacy:'Confidentialité',
 gUpd:'Mises à jour de l’application',updAuto:'Chercher une nouvelle version une fois par jour',updAutoHint:'Uniquement à l’ouverture de l’application',updNow:'Vérifier maintenant',
 version:v=>`Version ${v}`,checked:t=>`vérifiée le ${t}`,checking:'Vérification…',latest:'Vous avez la dernière version',updFail:'Vérification impossible, réessayez plus tard',available:v=>`La version ${v} est disponible`,
 update:'Mettre à jour',never:"Ne plus proposer",later:'Plus tard',downloading:p=>`Téléchargement… ${p} %`,confirm:'Confirmez l’installation dans la fenêtre Android',updErr:'Impossible d’installer la mise à jour',openPage:'Page de téléchargement',
 // цветовая тема
 preview:'Aperçu',previewHint:'Effectif après « Appliquer »',solid:'Couleurs unies',gradients:'Dégradés',custom:'Thème personnalisé',kinds:['Une couleur','Dégradé'],stops:['Couleur 1','Couleur 2'],dirs:['De gauche à droite','De haut en bas'],hsl:['Teinte','Saturation','Luminosité'],
 colors:['Bleu','Émeraude','Cerise','Violet','Terre cuite','Graphite','Citron vert','Jaune citron','Bleu ciel'],grads:['Coucher de soleil','Océan','Aurore boréale','Fruits rouges','Nuit','Grenade','Mojito','Pêche','Lagon'],
 icon:'Icône de l’application',icons:['Classique','Arménie','Québec','Version 1.0'],special:'Spéciales',iconHint:'C’est le téléphone qui choisit la forme, ronde ou carrée. Après « Appliquer », l’application se ferme et l’icône change en quelques secondes.',
 cancel:'Annuler',apply:'Appliquer',
 // валюты
 chosen:'Sélectionnées',dragHint:'Faites glisser les points pour changer l’ordre. Gardez au moins deux devises.',add:'Ajouter une devise',search:'Nom ou code',none:'Aucun résultat',move:'Déplacer',remove:'Retirer',
 // свои курсы
 ownNote:'Saisissez un taux, il est enregistré aussitôt. Ensuite, les taux ne s’actualisent plus tant que vous n’avez pas touché « Revenir aux taux automatiques ».',reset:'Revenir aux taux automatiques',
 // виджет
 addW:'Touchez un widget pour l’ajouter',wKinds:[['2 devises','Large'],['Jusqu’à 5 devises','Large, sur une ligne'],['4 devises','En colonne'],['Un seul taux','Petit, comme une icône']],
 pinHint:'Ou appuyez longuement sur un espace vide de l’écran d’accueil du téléphone, touchez « Widgets » et cherchez bangarang exchange.',
 pairT:'Devises de « 2 devises » et « Un seul taux »',bigT:'Devises de « Jusqu’à 5 devises » et « 4 devises »',bigHint:'Les premières de « Mes devises ». Touchez pour modifier.',
 nth:n=>`Devise ${n}`,anim:'Chat animé',animHint:'Il ne bouge que lorsque l’écran d’accueil est visible',
 // первый запуск и что нового
 // первый запуск
 su:{purr:'Ronron',t:'Tape un montant, je le convertis dans les autres devises. Tu peux même le faire sur l’écran d’accueil, dans mon widget.',ask:'On règle l’application à ton goût ?',yes:'Oui, allons-y',skip:'Passer',skipAll:'Tout passer',need:'Choisis deux devises',more:'Choisis-en encore une',step:(a,b)=>`Étape ${a} sur ${b}`,color:'Quelle couleur te plaît ?',cur:'De quelles devises as-tu besoin ?',order:'Touches-en au moins deux, dans l’ordre voulu : la première sera en haut.',find:'Trouver ta devise',next:'Suivant',wt:'Quel widget veux-tu ?',wx:'Touche un widget pour l’ajouter à l’écran d’accueil. Tu peux convertir sur place, sans ouvrir l’application.',end:'C’est prêt !',later:'Tu peux tout changer dans les paramètres.',again:'Refaire la configuration initiale'},
 hi:'Barev ! Moi, c’est Kotik, je m’occupe des devises.',hiTips:['Les calculs marchent aussi : 1200+350','J’actualise les taux une fois par jour'],hiEnd:'Et tu peux aussi me caresser',hiGo:'Commencer',
 newIn:v=>`Nouveautés de la version ${v}`,ok:'Compris',
 // лицензии и приватность: [название, текст, ссылка]
 legal:[
  ['L’application','Application open source sous licence MIT. Copyright (c) 2026 Sam (samveselov). Fournie telle quelle, sans garantie.','https://github.com/samveselov/bangarang-exchange'],
  ['Taux de change','Rates by Exchange Rate API. Taux moyens du marché, à titre indicatif : les bureaux de change et les banques donnent en général 1 à 3 % de moins.','https://www.exchangerate-api.com'],
  ['Taux de secours','Utilisés uniquement jusqu’à la première connexion. Issus du projet exchange-api, CC0.','https://github.com/fawazahmed0/exchange-api'],
  ['Calculatrice','Bibliothèque exp4j, Apache License 2.0.','https://github.com/fasseg/exp4j'],
  ['Bibliothèques Android','AndroidX WebKit, WorkManager et Kotlin, Apache License 2.0. WebKit contient une partie de Chromium, sous licence BSD.','https://developer.android.com/jetpack/androidx'],
  ['Noms et symboles des devises','Issus d’Unicode CLDR, Unicode License v3.','https://cldr.unicode.org'],
  ['Chat','D’après Cat sprites de Shepardskin, OpenGameArt, CC0.','https://opengameart.org/content/cat-sprites'],
  ['Outils','Claude Code d’Anthropic, Android Studio, Gradle.','https://claude.com/claude-code']],
 apache:'Textes des licences',
 priv:['L’application ne collecte rien sur vous : ni compte, ni publicité, ni statistiques d’utilisation.','Les montants, les devises et les paramètres restent sur ce téléphone.','L’application se connecte à Internet pour deux choses : télécharger les taux depuis open.er-api.com et rechercher les mises à jour sur GitHub. Comme tout site web, ces services voient votre adresse IP. Ces deux fonctions peuvent être désactivées dans les paramètres.','Une mise à jour n’est téléchargée depuis GitHub qu’après un appui sur « Mettre à jour ».']
};
