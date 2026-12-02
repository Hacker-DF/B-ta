# bêta (version web)

Maquette interactive de la messagerie bêta : inscription, liste des discussions, ajout de contacts et envoi de messages.

## Lancer le projet

1. Installe Node.js (version LTS) depuis nodejs.org.
2. Dans le dossier du projet, ouvre un terminal et tape :

   ```
   npm install
   npm run dev
   ```

3. Ouvre **http://localhost:5173** dans ton navigateur.

Pour arrêter le site, appuie sur `Ctrl + C` dans le terminal.

## Parcours

1. **Accueil** : « Accepter et continuer ».
2. **Numéro** : choisis l'indicatif, saisis ton numéro.
3. **Code** : saisis 6 chiffres. En mode démonstration, n'importe quel code de 6 chiffres est accepté.
4. **Profil** : saisis ton nom.
5. **Discussions** : appuie sur **+** pour ajouter un contact, puis écris-lui.

## Fichiers

- `src/App.jsx` : tout l'écran (inscription, discussions, ajout de contact).
- `src/main.jsx` : point d'entrée.
- `src/index.css` : styles globaux (Tailwind).
- `index.html`, `package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js` : configuration.

## Mettre en ligne

```
npm run build
```

Le dossier `dist/` contient le site prêt à être publié.
# B-ta
