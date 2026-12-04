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

## Données (base locale)

Les contacts et les messages sont enregistrés dans le navigateur (localStorage) :

- ils restent après un rechargement de la page ;
- ils sont propres à chaque numéro de téléphone ;
- ils ne sont **pas** partagés entre appareils, et disparaissent si tu effaces les données du navigateur.

Le fichier `src/storage.js` regroupe toutes les lectures et écritures. Pour une vraie base partagée entre appareils, il faudra un serveur (par exemple Supabase).

## Connexion par e-mail (Supabase)

1. Dans Supabase, ouvre **Authentication → Providers → Email** et vérifie que le fournisseur e-mail est activé.
2. Dans **Authentication → Email Templates**, ouvre le modèle « Magic Link » et ajoute `{{ .Token }}` dans le texte : le code à 6 chiffres apparaît alors dans l'e-mail.
3. Dans **SQL Editor**, colle le contenu du fichier `supabase/schema.sql` et exécute-le une seule fois.
4. Dans **Project Settings → API**, copie l'URL et la clé « anon public ».
5. Dans le dossier du projet, copie `.env.example` en `.env.local` et remplace les deux valeurs.
6. Relance `npm run dev` (il faut le relancer après avoir créé `.env.local`).

Le service d'envoi d'e-mails intégré à Supabase est limité en nombre d'envois : pour des tests, c'est suffisant.

## Mode actuel : compte anonyme (sans vérification)

Pour l'instant, l'inscription ne demande ni e-mail ni code : l'appli ouvre un compte anonyme Supabase.

Dans Supabase, active une fois : **Authentication → Sign In / Providers → Anonymous Sign-Ins → Enable**.

Limites : le compte est lié au navigateur. Si tu effaces les données du navigateur, tu perds l'accès à ce compte. La vérification par e-mail pourra être ajoutée plus tard.

## Profil (pays, langue, photo)

Le formulaire d'inscription demande le nom, le pays, la langue et une photo. Pour que ces champs soient enregistrés, exécute une fois `supabase/migration_profil.sql` dans **SQL Editor** de Supabase.

La photo est réduite à 256 px et stockée directement dans la base. C'est simple pour débuter ; pour de nombreux utilisateurs, on passera au stockage de fichiers de Supabase.

La langue est enregistrée, mais l'interface reste en français pour l'instant.

## Présence et paramètres

- **Connectés maintenant** : la liste de la barre latérale montre les utilisateurs connectés en direct. Pour vérifier que deux personnes sont connectées : ouvre l'appli dans ton navigateur normal avec un compte, puis dans une fenêtre de navigation privée avec un autre nom. Chacune doit voir l'autre apparaître.
- **Paramètres** (icône engrenage) : statut « en ligne » visible ou caché. Le réglage est enregistré dans la table `user_settings`.

Dans Supabase, exécute une fois `supabase/parametres.sql` (SQL Editor → New query → Run).

## Paramètres

Menu (icône engrenage) :
- **Mon profil** : modifier nom, prénoms, e-mail, pays, langue et photo.
- **Confidentialité** : statut « en ligne » (fonctionnel), photo visible par les autres (bientôt).
- **Messages et notifications** : bip à la connexion d'un utilisateur (fonctionnel), accusés de lecture (bientôt).
- **Compte** : se déconnecter.

Script SQL à exécuter une fois : `supabase/parametres_v2.sql`.

## Contacts et messages

1. Exécute une fois `supabase/complet.sql` (SQL Editor → New query → Run). Il est sans risque à relancer.
2. Ajouter un contact : bouton **+**, puis l'e-mail d'une personne qui a déjà un compte bêta. Le lien est créé dans les deux sens.
3. Envoyer un message : sélectionne un contact, écris, appuie sur Envoyer. Le message arrive en direct chez l'autre personne.

Pour tester : deux comptes, un dans le navigateur normal, un en navigation privée, chacun avec l'e-mail de l'autre comme contact.

## Accusés de lecture et messages non lus

1. Exécute une fois `supabase/lecture.sql` (SQL Editor → New query → Run).
2. Dans une discussion, ✓ signifie « envoyé » et ✓✓ « lu ».
3. Une pastille avec un nombre apparaît à côté d'une discussion quand elle contient des messages non ouverts.

Le réglage « Accusés de lecture » contrôle si l'expéditeur voit ✓✓. Les messages non lus sont mémorisés sur cet appareil.

## Connexion avec Google

Les données restent dans Supabase ; seule la connexion passe par Google.

**Dans Google Cloud Console** (console.cloud.google.com) :
1. Crée un projet, par exemple « beta ».
2. Configure l'écran de consentement OAuth : nom de l'appli « bêta », ton e-mail de contact. Tant que l'appli est en mode test, ajoute ton adresse Google dans « Test users ».
3. Crée des identifiants : **OAuth client ID**, type **Web application**. Dans « Authorized redirect URIs », colle l'adresse indiquée sur la page Google de Supabase (de la forme `https://xxxx.supabase.co/auth/v1/callback`).
4. Copie le **Client ID** et le **Client secret**.

**Dans Supabase** :
1. **Authentication → Sign In / Providers → Google** : active le fournisseur, colle le Client ID et le Client secret, puis Save.
2. **Authentication → URL Configuration** : Site URL = `http://localhost:5173`, et ajoute la même adresse dans « Redirect URLs ».

## Mise en ligne sur GitHub Pages

Le site est compilé et publié automatiquement par GitHub Actions (fichier `.github/workflows/deploy.yml`).

1. Dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret**. Crée deux secrets : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (mêmes valeurs que `.env.local`).
2. **Settings → Pages → Build and deployment → Source** : choisis **GitHub Actions** (et non « Deploy from a branch »).
3. Ouvre l'onglet **Actions** : attends la coche verte.
4. Le site est à l'adresse https://hacker-df.github.io/B-ta/
5. Dans Supabase (**Authentication → URL Configuration**), ajoute cette adresse dans **Redirect URLs** pour que la connexion Google revienne sur le site.
