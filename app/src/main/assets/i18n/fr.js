export default {
 name:'Français',loc:'fr-FR',
 // главный экран
 refresh:'Actualiser les taux',editCur:'Modifier les devises',
 quick:c=>`Montants rapides en ${c} :`,clear:'Effacer le montant',ops:['plus','moins','multiplié par','divisé par','pour cent','trois zéros','égale'],
 live:t=>`Taux au ${t}`,old:t=>`Hors ligne, taux au ${t}`,fallback:t=>`Hors ligne, taux de secours au ${t}`,manual:'Vos propres taux, sans mise à jour',loading:'Mise à jour des taux…',
 aged:t=>`Taux anciens, au ${t}`,second:t=>`Taux au ${t}, seconde source`,real:'Taux du marché, un bureau de change donne souvent moins',vs:'Comparer avec le taux du marché',
 apart:(c,p)=>`${c} : les sources diffèrent de ${p}`,apartNote:'L’application ne sait pas laquelle a raison et utilise la première. Vérifiez auprès de votre banque avant de changer.',
 got:t=>`Taux du marché mis à jour le ${t}`,paused:'En pause : vos propres taux sont activés',resetYes:'Revenir',addRow:'Ajouter un widget',
 author:'Auteur : samveselov sur GitHub',
 // кот
 pet:'Caresser le chat',purr:'ronron ♥',wake:'miaou ?!',
 says:["Zdravstvuyte", "Encore !", "À gauche… voilà !", "Derrière l’oreille !", "Même pas mal", "Où est mon poisson ?", "1 ֏ = 1 ronron", "J’échange, un poisson ?", "Frais : un poisson", "Je travaille, là", "Tope là !", "On mange ?"],night:"Il est tard…",brag:["J’ai appris un truc !","Regarde ce que je sais faire !"],held:["Je suis long","Je te tiens !","Encore !"],hk:["Shai-bu !","Ding !","Buuut !","On remet ça !"],bul:['Blup','Blup toi-même'],pal:"On fait route ensemble",yum:"C’est pas moi.",
 // настройки
 back:'Retour',close:'Fermer',
 menu:'Menu',feats:'Fonctions',nick:{hand:'',banks:'',booths:'Historique des bureaux',share:'Partager'},
 gLook:'Apparence',theme:'Thème de couleurs',share:'Partager l’application',shareBy:[['Envoyer un lien','Vers la dernière version sur GitHub'],['Envoyer le fichier APK','La version que vous avez'],['Afficher un code QR','Pour une personne à côté de vous']],qrNote:'Scannez le code avec l’appareil photo d’un autre téléphone pour obtenir la dernière version.',shareText:'bangarang exchange, un convertisseur de devises avec des widgets et un chat :',mode:'Mode clair ou sombre',modes:['Comme le téléphone','Clair','Sombre'],lang:'Langue',
 gCur:'Devises',curs:'Mes devises',
 gRates:'Taux de change',auto:'Actualiser les taux automatiquement',autoHint:'Si l’option est désactivée, les taux ne changent que lorsque vous appuyez sur ↻',own:'Vos propres taux',ownHint:'Par exemple, ceux de votre bureau de change',ownOn:'Activés, actualisation automatique en pause',
 widget:'Widgets',
 gAbout:'À propos',news:'Nouveautés',licenses:'Licences et sources',privacy:'Confiden\u00adtialité',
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
 // сверить курс обменника
 buyIs:(a,b)=>`Le bureau achète vos ${a}. Pour 1 ${a}, vous recevez ce montant en ${b}. C’est le plus petit nombre.`,sellIs:(a,b)=>`Le bureau vous vend des ${a}. Pour 1 ${a}, vous payez ce montant en ${b}. C’est le plus grand nombre.`,cols:['vous recevez','vous payez'],fillIn:'Recopiez les taux affichés',pricesIn:'prix en',howMuch:'Montant',mid:s=>`marché ${s}`,
 swapped:'BUY est en général plus bas que SELL. Vérifiez que les colonnes ne sont pas inversées.',
 booths:'Historique des bureaux de change',where:'Commentaire\u00a0: rue, magasin',boothAdd:n=>`Enregistrer le bureau n°\u00a0${n}`,no:n=>`n° ${n}`,days:['Aujourd’hui','Hier'],sortBy:c=>`Meilleurs taux ${c} en premier`,best:'le meilleur',spread:(d,s)=>`Écart entre le meilleur et le pire\u00a0: ${d} pour ${s}`,gapNote:'Le pourcentage indique l’écart avec le taux du marché au moment de l’enregistrement.',oldDays:'Jours précédents : ces taux ont pu changer.',noBooths:'La liste du jour apparaîtra ici. Le meilleur taux sera en tête.',
 bestToday:(r,w)=>`Le meilleur du jour\u00a0: ${r}, ${w}`,entries:n=>`Entrées\u00a0: ${n}`,boothsClear:'Effacer l’historique',clearAsk:'Effacer l’historique ?',clearAll:n=>`Les entrées de toutes les devises seront supprimées\u00a0: ${n}. Impossible de les récupérer.`,boothDel:'Supprimer',boothUse:'Remettre au tableau',
 hand:'Vérifier le bureau de change',getFor:(x,y)=>`Vous donnez ${x} et recevez ${y}`,payFor:(x,y)=>`Vous recevez ${x} et payez ${y}`,
 atMarket:s=>`Au taux du marché : ${s}`,lose:(s,p)=>`Vous perdriez ${s}, soit ${p}`,gain:(s,p)=>`Mieux que le marché de ${s}, soit ${p}`,even:'Presque le taux du marché',odd:'Ce taux est très loin du marché. Vérifiez la saisie.',
 useAll:s=>`Utiliser ${s} partout`,using:'Ce taux s’applique maintenant dans toute l’application. Les taux ne s’actualisent plus automatiquement.',
 // дополнения и курсы банков
 ad:{title:'Compléments',hint:'Au choix : données supplémentaires',add:'Ajouter',drop:'Retirer',open:'Ouvrir',why:'Les compléments sont facultatifs. Leurs données ne sont téléchargées qu’une fois ajoutés.',from:'La liste et les données des compléments viennent de GitHub.',fail:'Impossible de charger la liste. Vérifiez votre connexion.',addFail:'Impossible de télécharger les données. Vérifiez votre connexion et réessayez.',
  askT:'Afficher les taux des banques ?',askP:'Voyez dans quelle banque il vaut mieux vendre ou acheter, et convertissez à son taux.',on:'Activer',askN:'C’est un complément : ses données viennent de GitHub, pas encore pour tous les pays. À retirer dans Menu, Compléments.'},
 bn:{title:'Taux des banques',now:(b,k)=>`En cours : ${b}, ${k}`,best:(x,y)=>`Jusqu’à ${y} pour ${x}`,kinds:['Espèces','Virement'],give:c=>`Donner ${c}`,get:c=>`Obtenir ${c}`,market:'Taux du marché',back:'Remettre sur l’écran principal',bank:'Banque',ask:'Vérifiez le taux auprès de la banque avant de changer.',own:t=>`taux au ${t}`,mark:'marché',
  iGive:'Je donne',iGet:'Je reçois',swap:'Inverser les devises',buys:c=>`Au tableau, c’est BUY : la banque achète ${c}`,sells:c=>`Au tableau, c’est SELL : la banque vend ${c}`,fair:s=>`Au taux du marché, ce serait ${s}`,use:'Utiliser sur l’écran principal',on:'Utilisé sur l’écran principal',hist:'Historique du taux',site:'Site de la banque',wid:'L’écran principal utilise un seul taux, BUY : celui auquel la banque a pris votre devise. Les widgets et la fenêtre rapide utilisent le taux du marché.',
  more:(s,d)=>`En banque, vous recevez ${s}, soit ${d} de plus`,less:(s,d)=>`En banque, vous payez ${s}, soit ${d} de moins`,etc:(l,n)=>`${l} et ${n} autres`},
 // график
 chart:'Courbe du taux',spans:['Semaine','Mois','6 mois','Année'],over:['Sur une semaine','Sur un mois','Sur 6 mois','Sur un an'],high:'Le plus haut',low:'Le plus bas',chartTip:'Faites glisser le doigt sur la courbe pour voir le taux de n’importe quel jour.',chartSrc:'Taux du marché, données Frankfurter. Un bureau de change donne souvent moins.',
 ch:{go:'Courbe',tabs:['Marché','Banque','Comparer','Toutes'],what:'Devise et type de taux',side:'Donner ou obtenir',vs:'vs marché',bank:'Ajouter une banque à la courbe',full:'Trois banques au maximum. Pour en ajouter une autre, retirez-en une avec ×.',pick:'Ajouter une banque',drop:b=>`Retirer de la comparaison\u00a0: ${b}`,best:'meilleur taux',no:'Pas de taux ce jour-là',n:['banque','banques','banques'],wins:(b,w,n)=>`Le plus souvent en tête\u00a0: ${b}, ${w} jours sur ${n}.`,tip:'Touchez une banque pour faire ressortir sa courbe.',
  none:'Pas encore d’historique pour cette banque.',since:d=>`L’historique de cette banque commence le ${d} et s’enrichit chaque jour.`,sinceOf:(b,d)=>`${b}\u00a0: l’historique commence le ${d} et s’enrichit chaque jour.`,sinceMost:d=>`Pour la plupart des banques, l’historique commence le ${d} et s’enrichit chaque jour.`,src:'Marché\u00a0: données Frankfurter. Banques\u00a0: sites des banques, projet bangarang-banks.'},
 wait:'Chargement…',noHist:'Pas d’historique pour ces deux devises',histFail:'Impossible de charger la courbe. Vérifiez votre connexion.',retry:'Réessayer',
 // виджет
 addW:'Touchez un widget pour l’ajouter',wKinds:[['2 devises','Large'],['Jusqu’à 5 devises','Large, sur une ligne'],['4 devises','En colonne'],['Un seul taux','Petit, comme une icône']],
 pinHint:'Ou appuyez longuement sur un espace vide de l’écran d’accueil du téléphone, touchez « Widgets » et cherchez bangarang exchange.',
 pairT:'Devises de « 2 devises » et « Un seul taux »',bigT:'Devises de « Jusqu’à 5 devises » et « 4 devises »',bigHint:'Les premières de « Mes devises ». Touchez pour modifier.',
 nth:n=>`Devise ${n}`,anim:'Chat animé',animHint:'Il ne bouge que lorsque l’écran d’accueil est visible',
 // первый запуск и что нового
 // первый запуск
 su:{purr:'Ronron',ask:'On règle l’application à ton goût ?',yes:'Oui, allons-y',skip:'Passer',skipAll:'Tout passer',need:'Choisis deux devises',more:'Choisis-en encore une',step:(a,b)=>`Étape ${a} sur ${b}`,color:'Quelle couleur te plaît ?',cur:'De quelles devises as-tu besoin ?',order:'Touches-en au moins deux, dans l’ordre voulu : la première sera en haut.',find:'Trouver ta devise',next:'Suivant',wt:'Quel widget veux-tu ?',wx:'Touche un widget pour l’ajouter à l’écran d’accueil. Tu peux convertir sur place, sans ouvrir l’application.',end:'C’est prêt !',again:'Refaire la configuration initiale',
  can:[['Je convertis tous les montants','Vers toutes tes devises, même en widget'],['Je vérifie le bureau de change','Tu sais ce que tu perds avant de changer'],['Je montre les taux des banques','En option, pas encore pour tous les pays']],
  at:['Le bouton en bas de l’écran principal','Le bouton avec cette icône, au-dessus','L’engrenage, en haut à droite','Au même endroit, sous l’engrenage'],
  ex:'Exemple',bt:'Tu changes de l’argent au bureau de change\u00a0?',bx:'Recopie le taux affiché et je te dis combien tu perds par rapport au marché.',bh:'Note plusieurs bureaux, le meilleur du jour passe en premier',lt:'Quelle banque est la plus avantageuse\u00a0?',lx:'Le meilleur taux est en premier. Saisis un montant pour voir combien tu reçois dans chaque banque.',ln:'Je te montre comment l’activer à l’étape suivante.',kt:'Taux des banques et courbe',kx:'Tu vois comment le taux a changé sur une semaine, un mois ou un an.',ab:['Banque A','Banque B','Banque C'],on:'Pour activer les banques',how:['Touche l’engrenage en haut à droite','Ouvre «\u00a0Taux des banques\u00a0» et touche «\u00a0Activer\u00a0»','L’historique apparaît dans «\u00a0Courbe du taux\u00a0»'],kn:'La courbe du marché fonctionne tout de suite. Les taux des banques ne couvrent pas encore tous les pays.',
  rest:'Widgets et paramètres'},
 hi:'Barev ! Moi, c’est Kotik, je m’occupe des devises.',hiGo:'Commencer',
 newIn:v=>`Nouveautés de la version ${v}`,ok:'Compris',
 // лицензии и приватность: [название, текст, ссылка]
 legal:[
  ['L’application','Application open source sous licence MIT. Copyright (c) 2026 Sam (samveselov). Fournie telle quelle, sans garantie.','https://github.com/samveselov/bangarang-exchange'],
  ['Taux de change','Rates by Exchange Rate API. Taux moyens du marché, à titre indicatif : les banques et les bureaux de change donnent moins, et nettement moins pour des roubles en espèces.','https://www.exchangerate-api.com'],
  ['Seconde source et courbe','Frankfurter, une moyenne des taux de banques centrales de nombreux pays. L’application y compare les taux principaux et l’utilise si la source principale ne répond pas.','https://frankfurter.dev'],
  ['Compléments','Données facultatives que vous ajoutez vous-même. Les taux sont relevés sur les sites des banques par le projet bangarang-banks, et l’application les prend sur GitHub. À titre indicatif : vérifiez auprès de la banque avant de changer.','https://github.com/samveselov/bangarang-banks'],
  ['Taux de secours','Utilisés uniquement jusqu’à la première connexion. Issus du projet exchange-api, CC0.','https://github.com/fawazahmed0/exchange-api'],
  ['Calculatrice','Bibliothèque exp4j, Apache License 2.0.','https://github.com/fasseg/exp4j'],
  ['Bibliothèques Android','AndroidX WebKit, WorkManager et Kotlin, Apache License 2.0. WebKit contient une partie de Chromium, sous licence BSD.','https://developer.android.com/jetpack/androidx'],
  ['Noms et symboles des devises','Issus d’Unicode CLDR, Unicode License v3.','https://cldr.unicode.org'],
  ['Chat','D’après Cat sprites de Shepardskin, OpenGameArt, CC0.','https://opengameart.org/content/cat-sprites'],
  ['Outils','Claude Code d’Anthropic, Android Studio, Gradle.','https://claude.com/claude-code']],
 apache:'Textes des licences',
 priv:['L’application ne collecte rien sur vous : ni compte, ni publicité, ni statistiques d’utilisation.','Les montants, la liste de vos devises, les paramètres et l’historique des bureaux de change avec vos commentaires restent sur ce téléphone. Si la sauvegarde Android est activée, le système peut les copier dans votre compte Google.','Sans complément, l’application se connecte à Internet pour trois choses : télécharger les taux depuis open.er-api.com et api.frankfurter.dev, afficher la courbe depuis api.frankfurter.dev et rechercher les mises à jour sur GitHub. Comme tout site web, ces services voient votre adresse IP et, pour la courbe, les deux devises choisies. L’actualisation automatique des taux et la recherche de mises à jour peuvent être désactivées dans le menu.','Les compléments sont facultatifs. Quand vous ouvrez l’écran « Compléments » ou, avant tout ajout, « Taux des banques », leur liste est téléchargée depuis raw.githubusercontent.com (github.com/samveselov/bangarang-banks). Les données d’un complément viennent du même endroit, uniquement si vous l’avez ajouté. Vos calculs et la banque choisie n’y sont jamais envoyés.','Une mise à jour n’est téléchargée depuis GitHub qu’après un appui sur « Mettre à jour ».']
};
