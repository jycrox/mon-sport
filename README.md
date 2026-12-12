# Mon Sport (PWA, sans serveur)
Fichiers : index.html, style.css, logic.js (calculs), app.js (interface), sw.js (hors connexion), manifeste, icônes, police Caveat (licence OFL).

## Héberger gratuitement avec GitHub Pages
1. Créer un compte sur github.com, puis un dépôt **public** nommé `mon-sport`.
2. « Add file » > « Upload files » : envoyer tous les fichiers du ZIP (à la racine, sans dossier) puis « Commit changes ».
3. Settings > Pages > Source « Deploy from a branch », branche `main`, dossier `/ (root)`, Save.
4. Après une ou deux minutes, l’adresse est https://VOTRE-PSEUDO.github.io/mon-sport/

## Installer sur le Samsung
Ouvrir l’adresse dans Chrome, menu ⋮ > « Ajouter à l’écran d’accueil » > « Installer ».
Ouvrir une fois avec Internet, puis tester en mode avion.

## Mise à jour
Renvoyer les fichiers modifiés et augmenter le numéro CACHE dans sw.js. Fermer et rouvrir l’application deux fois.
Les données restent dans le téléphone ; effacer les données de Chrome les supprime, donc exporter régulièrement.
