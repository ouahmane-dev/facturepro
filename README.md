# FacturePro

Système complet de facturation, gestion de stock et pilotage commercial pour TPE et freelances.

[![Live Demo](https://img.shields.io/badge/Demo-facturepro.mouahmane.com-0E9F6E?logo=react&logoColor=white)](https://facturepro.mouahmane.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Fastify](https://img.shields.io/badge/Fastify-4.0-000000?logo=fastify&logoColor=white)](https://fastify.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.0-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)

## 🌐 Démo en ligne

🔗 **[facturepro.mouahmane.com](https://facturepro.mouahmane.com/)**

> Instance publique en mode démonstration (données fictives, paramètres verrouillés).

## ✨ Fonctionnalités

### Commercial & Facturation
- **7 types de documents** : Devis, Proformas, Factures, Bons de livraison, Avoirs, Bons de commande, Bons de réception.
- **Chaîne de conversion** : Devis → Facture → BL / BC → BR.
- **Numérotation légale** : Séquentielle et automatique par type et année.
- **TVA & Devises** : Gestion TVA 20% ou exonération, multi-devises.

### Gestion de Stock
- **Catalogue produits** : SKU, prix d'achat/vente, seuils d'alerte, catégories.
- **Mouvements** : Entrées, sorties, ajustements, retours avec traçabilité.
- **Valorisation** : CMUP (Coût Moyen Unitaire Pondéré).
- **Analyse ABC** : Classification des produits par valeur consommée.

### Pilotage & Finance
- **Tableau de bord** : KPIs temps réel, graphiques d'évolution.
- **Rapports** : CA, marges, top clients/produits, analyse ABC.
- **TVA & Comptabilité** : Déclarations trimestrielles, export CSV, FEC simplifié.

### Administration & Sécurité
- **4 profils** : Super Admin, Administrateur, Staff, Aide-comptable.
- **Permissions granulaires** : Matrice de droits par module et action.
- **Journal d'activité** : Traçabilité complète des actions sensibles.
- **Double mode** : Local (localStorage pour démo) et API (PostgreSQL pour production).

## 🛠 Stack Technique

| Couche | Technologies |
|--------|--------------|
| **Frontend** | React 18, React Router 6, Context API, CSS Custom |
| **Backend** | Fastify 4, Node.js |
| **Base de données** | PostgreSQL 16, Prisma 5 |
| **Sécurité** | JWT (httpOnly), bcrypt, Zod |

## 🚀 Installation

```bash
# Cloner le dépôt
git clone https://github.com/ouahmane-dev/facturepro.git
cd facturepro

# Installer les dépendances
npm install

# Lancer en mode démo (localStorage)
npm start