# Paiement en ligne (Stripe) et livraison (Shippo)

Ce guide explique comment mettre en service le paiement par carte et l'expédition automatique, d'abord en **mode test**, puis en production.

> Ne passez pas en production avant d'avoir validé toute la liste de tests de la section 8.

---

## 1. Comment ça marche

1. Le client remplit son panier, puis son adresse, et clique sur **Afficher les modes de livraison**.
   La fonction `shipping-rates` fait trois choses :
   - elle vérifie l'adresse auprès de Shippo ;
   - elle calcule les colis à partir du poids des produits et des cartons configurés ;
   - elle renvoie les tarifs USPS, UPS et FedEx, valables 30 minutes par défaut.
2. Le client choisit un tarif et clique sur **Payer par carte**. La fonction `checkout-create` :
   - revérifie que le panier, l'adresse et le tarif correspondent bien au devis et que le devis n'a pas expiré ;
   - crée la commande au statut `pending_payment`, avec un **stock réservé** ;
   - ouvre une page de paiement Stripe Checkout. La TVA américaine (sales tax) y est calculée par Stripe Tax.
3. Stripe appelle la fonction `stripe-webhook` :
   - **Paiement réussi** : la commande passe à `confirmed` / `paid`, puis l'étiquette Shippo est **achetée automatiquement**. La commande passe alors à `processing` et le numéro de suivi est enregistré.
   - **Paiement échoué ou session expirée** (31 minutes) : la commande est annulée, le stock est remis et l'utilisation du code promo est annulée.
4. Shippo appelle la fonction `shippo-webhook` à chaque mise à jour du suivi. La commande passe à `shipped`, puis à `delivered`. Le client voit le suivi dans **Mon compte**.

Règles de sécurité appliquées :

- Aucune étiquette n'est achetée avant la confirmation du paiement par Stripe.
- Une commande ne peut jamais être payée deux fois, ni recevoir deux étiquettes. Deux verrous l'empêchent : la table `webhook_events` et la contrainte d'unicité `shipments.order_id`.
- Une commande n'est jamais marquée « expédiée » sans étiquette.
- Le site ne voit ni ne stocke jamais de numéro de carte.
- Les clés secrètes ne sont que côté serveur, dans les secrets Supabase.
- Aucun remboursement n'est fait automatiquement : l'admin les déclenche depuis la fiche commande.
- Stripe et Shippo doivent être dans le même mode (test + test, ou production + production). Sinon les fonctions refusent de tourner.

---

## 2. Base de données

Appliquez la migration `supabase/migrations/20261222000001_online_payments_shipping.sql`, après `20261222000000_customer_accounts.sql`.

Deux méthodes :

- **SQL Editor** de Supabase : collez le fichier entier, puis cliquez sur **Run**.
- **CLI** : `supabase db push`, après `supabase login` avec le compte qui possède le projet.

La migration ne supprime aucune donnée :

- Les anciennes colonnes WhatsApp des commandes restent pour l'historique.
- Les anciennes commandes confirmées sont marquées `paid`.
- Les anciennes fonctions de commande WhatsApp ne sont plus appelables.

---

## 3. Stripe

1. Créez ou ouvrez votre compte sur <https://dashboard.stripe.com> et restez en **mode Test**.
2. **Clés** : dans *Developers → API keys*, copiez la **Secret key** (`sk_test_…`).
3. **Stripe Tax** : dans *Settings → Tax* :
   - Renseignez l'adresse d'origine de l'entreprise.
   - Ajoutez vos **enregistrements** (*registrations*) dans les États où vous devez collecter la taxe. Sans enregistrement, Stripe calcule 0 $ de taxe.
   - Choisissez un **code de taxe produit par défaut**, par exemple *General – Tangible Goods*, ou *Food* pour l'épicerie selon votre conseil fiscal.
4. **Webhook** : dans *Developers → Webhooks → Add endpoint* :
   - URL : `https://dxgmwztjvfqtcaiievte.supabase.co/functions/v1/stripe-webhook`
   - Événements à cocher :
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `checkout.session.async_payment_failed`
     - `checkout.session.expired`
     - `charge.refunded`
   - Copiez ensuite le **Signing secret** (`whsec_…`).

---

## 4. Shippo

1. Créez un compte sur <https://apps.goshippo.com>.
2. Dans *Settings → API*, copiez le **Test token** (`shippo_test_…`).
3. Dans *Settings → Carriers*, vérifiez que USPS, UPS et FedEx sont activés. Les comptes Shippo par défaut suffisent ; vous pouvez aussi connecter vos propres comptes transporteurs.
4. **Webhook** : dans *Settings → Webhooks*, ajoutez :
   - Événement : `track_updated`
   - URL : `https://dxgmwztjvfqtcaiievte.supabase.co/functions/v1/shippo-webhook?token=VOTRE_JETON`
   - `VOTRE_JETON` est une longue chaîne aléatoire que vous choisissez, par exemple le résultat de `openssl rand -hex 32`. C'est la même valeur que le secret `SHIPPO_WEBHOOK_TOKEN` ci-dessous.

---

## 5. Secrets des fonctions

`SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis automatiquement par Supabase. Il reste à définir les secrets suivants, **jamais dans le code ni dans un fichier `.env` du site**.

Avec la CLI, connectée au bon compte :

```bash
supabase login
supabase link --project-ref dxgmwztjvfqtcaiievte
supabase secrets set \
  STRIPE_SECRET_KEY=sk_test_... \
  STRIPE_WEBHOOK_SECRET=whsec_... \
  SHIPPO_API_TOKEN=shippo_test_... \
  SHIPPO_MODE=sandbox \
  SHIPPO_WEBHOOK_TOKEN=votre_jeton_aleatoire \
  APP_URL=https://votre-domaine.com
```

Vous pouvez aussi passer par le tableau de bord Supabase : *Edge Functions → Secrets*.

| Secret | Rôle |
|---|---|
| `STRIPE_SECRET_KEY` | Clé secrète Stripe (`sk_test_` en test, `sk_live_` en production) |
| `STRIPE_WEBHOOK_SECRET` | Signature du webhook Stripe (`whsec_…`) |
| `SHIPPO_API_TOKEN` | Jeton API Shippo (`shippo_test_` ou `shippo_live_`) |
| `SHIPPO_MODE` | `sandbox` ou `production`. Doit correspondre au type de jeton. |
| `SHIPPO_WEBHOOK_TOKEN` | Jeton secret présent dans l'URL du webhook Shippo |
| `APP_URL` | Adresse publique du site, utilisée pour les retours depuis Stripe |

---

## 6. Déploiement des fonctions

```bash
supabase functions deploy shipping-rates checkout-create checkout-status stripe-webhook shippo-webhook admin-shipping
```

`supabase/config.toml` désactive déjà la vérification JWT pour `stripe-webhook` et `shippo-webhook`, car Stripe et Shippo n'envoient pas de jeton Supabase. Ces deux fonctions se protègent autrement :

- `stripe-webhook` vérifie la signature Stripe ;
- `shippo-webhook` vérifie le jeton secret, puis relit le suivi directement chez Shippo.

Puis redéployez le site (Vercel ou Render) pour publier le nouveau front.

---

## 7. Configuration dans l'admin

1. Ouvrez **Expéditions → Réglages** (`/admin/shipping/settings`) et renseignez :
   - l'**adresse d'expédition** (d'où partent les colis) ;
   - les **transporteurs** proposés aux clients ;
   - la durée de validité des tarifs et le format d'étiquette ;
   - au moins un **carton actif**, avec ses dimensions, son poids maximal (contenu compris) et son poids à vide.
2. Cliquez sur **Tester**. Les 4 lignes doivent être vertes : Stripe, Shippo, modes cohérents, adresse et cartons.
3. Dans **Produits**, renseignez le **poids d'expédition** de chaque produit, plats compris. La liste affiche un badge « Poids manquant ». **Un produit sans poids ne peut pas être commandé.**

---

## 8. Tests en mode test (obligatoires avant la production)

Utilisez les cartes de test Stripe : `4242 4242 4242 4242`, n'importe quelle date future, n'importe quel CVC. Aucun vrai paiement n'est fait, et les étiquettes Shippo de test sont gratuites.

- [ ] Panier → adresse valide → les tarifs USPS, UPS et FedEx s'affichent.
- [ ] Une adresse invalide affiche un message clair.
- [ ] Payer avec `4242…` : la page de confirmation affiche « payée ». La commande admin est `confirmed`/`paid`, puis `processing` avec une étiquette et un n° de suivi.
- [ ] Le montant payé dans Stripe correspond à : sous-total − remise + livraison + taxe.
- [ ] Payer avec `4000 0000 0000 0002` (carte refusée) : la commande reste en attente, puis est annulée à l'expiration avec le stock remis.
- [ ] Cliquer sur « Retour » sur la page Stripe : le bandeau « paiement annulé » s'affiche et le panier est intact.
- [ ] Code promo : la remise apparaît sur la page Stripe.
- [ ] Remboursement partiel puis total depuis la fiche commande : les statuts `partially_refunded` puis `refunded` s'affichent.
- [ ] Annuler une étiquette (« void ») depuis la fiche commande.
- [ ] Dans le tableau de bord Stripe, *Developers → Webhooks → Resend* d'un événement déjà traité : rien n'est fait en double.
- [ ] Le suivi d'un colis de test s'affiche dans « Mon compte ». Shippo propose des numéros de test, par exemple le transporteur `shippo` avec `SHIPPO_TRANSIT`, ou `SHIPPO_DELIVERED` pour un colis livré.
- [ ] Commande sans compte (invité) et commande avec compte.

---

## 9. Passage en production

À faire seulement après validation de la section 8.

1. Stripe : activez le compte (identité, compte bancaire) et vérifiez les enregistrements Stripe Tax en **mode Live**.
2. Créez le webhook Stripe en **Live** (mêmes URL et événements) et récupérez son nouveau `whsec_`.
3. Shippo : ajoutez un moyen de paiement (les étiquettes réelles sont facturées) et copiez le **Live token**.
4. Remplacez les secrets :
   - `STRIPE_SECRET_KEY=sk_live_…`
   - `STRIPE_WEBHOOK_SECRET=whsec_…` (celui du webhook Live)
   - `SHIPPO_API_TOKEN=shippo_live_…`
   - `SHIPPO_MODE=production`
5. Cliquez sur **Tester** dans l'admin : les deux modes doivent afficher `live`.
6. Faites une vraie petite commande, puis remboursez-la et annulez l'étiquette.

---

## 10. En cas de problème

| Situation | Que faire |
|---|---|
| Badge **Étiquettes à traiter** sur le tableau de bord | Ouvrir la commande et lire l'erreur, puis corriger (adresse, poids, carton…) et cliquer sur **Relancer l'achat de l'étiquette**. |
| Statut **À vérifier** (`needs_review`) | Shippo n'a pas répondu pendant l'achat. Vérifier sur le tableau de bord Shippo si une étiquette existe. S'il n'y en a pas, cliquer sur **Vérifié : aucune étiquette achetée**, puis relancer. Ne jamais relancer sans vérifier, au risque de payer deux étiquettes. |
| Montant payé différent du montant attendu | La commande est payée mais marquée `action_required` : contrôler dans Stripe avant d'expédier. |
| « Shipping is not configured » au checkout | Adresse d'expédition ou carton manquant dans les réglages. |
| « Weight missing » au checkout | Un produit du panier n'a pas de poids. |

## 11. Limites connues

- **Plats cuisinés** : ils sont expédiés comme les autres colis, sans service frigorifique ni garantie de délai. Choisissez des services rapides et des cartons adaptés, et réfléchissez à désactiver les services lents.
- Les **étiquettes de retour** ne sont pas générées automatiquement : un retour se gère manuellement, puis le remboursement se fait depuis la fiche commande.
- USPS ne gère pas les envois multi-colis. Pour les commandes très lourdes réparties sur plusieurs cartons, seuls UPS et FedEx peuvent être proposés.
- Les commandes à problème ne déclenchent **aucune notification par email à l'admin** : surveillez le tableau de bord.
- Les emails de confirmation au client sont ceux de Stripe. Activez *Settings → Emails → Successful payments* dans Stripe.
