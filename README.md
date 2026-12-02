# LOCO Clothings — boutique en ligne

Le site de **lococlothings.com** : un code qui t'appartient, hébergé gratuitement sur Cloudflare.

## Avancement

| Étape | Contenu | État |
|---|---|---|
| 1 | Site public : accueil, boutique, catégories, fiche produit, panier, FAQ, contact, pages légales | ✅ validé |
| 2 | Paiement SumUp + enregistrement des commandes | ✅ à valider (mode test) |
| 3 | Espace admin (produits, bandeau, diaporama, pages, logo, commandes, codes promo, stats…) | à faire |
| 4 | Branchement de l'appli Postmark + mails clients | à faire |
| 5 | Mise en ligne + bascule du domaine | à faire |

## Comment c'est construit (pour info)

- `src/` : le serveur (pages du site), qui tourne sur **Cloudflare Workers**
- `public/` : style (`css/`), petites animations (`js/`), polices
- `migrations/` : la structure de la base de données (**Cloudflare D1**)
- `seed/` : le contenu de départ, repris de l'ancien site SumUp (textes, produit, photos)
- Les photos et le logo sont stockés dans **Cloudflare R2**

## Lancer le site sur un ordinateur (développeur)

```bash
npm install
npm run setup:local   # crée la base locale et y met le contenu de départ
npm run dev           # site visible sur http://localhost:8787
```
