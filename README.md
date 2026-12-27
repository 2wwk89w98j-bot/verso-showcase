# Verso — Vitrine publique (PoC d’audit contractuel B2B)

> **Statut du projet : Proof of Concept (PoC) arrêté à 0 €/mois.**  
> **Démonstration vidéo** : <https://youtu.be/fIJdNJ4h2fg>  
> **Contact** : <https://www.linkedin.com/in/nima-farzad-609470404>

> **Avertissement** : Verso est un prototype technique d’aide à la revue documentaire et à la conformité B2B. Il **ne constitue pas un conseil juridique** et ne remplace pas la validation d’un juriste ou d’un délégué à la protection des données (DPO).

---

## Pourquoi le dépôt applicatif complet est privé

Ce dépôt vitrine présente l’architecture, des métriques de benchmark honnêtes et un extrait de code illustrant le pré-traitement de confidentialité. Le code source complet de l’application (backend, migrations, suite E2E, connecteurs d’authentification et génération de rapports exécutifs) est conservé dans un dépôt privé afin de :

- protéger l’intégralité de la base de code métier et des gabarits de revue ;
- éviter toute exposition accidentelle de configuration d’environnement ou de logique interne de sécurité ;
- garder une vitrine sobre, lisible et immédiatement auditable pour un usage portfolio.

---

## Vue d’ensemble & stack technique

Verso est un orchestrateur d’audit contractuel orienté conformité européenne, conçu autour de trois principes : **traçabilité des citations**, **validation humaine obligatoire (Human-in-the-Loop)** avant export sur constats bloquants, et **maîtrise FinOps** (estimation de coût par requête et plafond mensuel).

| Couche | Technologies retenues dans le PoC |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Express, Bun (runtime dev, tests et image Docker de production), TypeScript, `helmet` (CSP/headers), contrôle CSRF `Origin`/`Referer` |
| Données & fichiers | PostgreSQL (isolation multi-tenant), stockage objet privé proxifié (sans URL publique) |
| Moteurs IA | API Gemini (cloud) & connecteur optionnel Ollama (local) |
| Traitement PDF & rapports | `unpdf` (extraction), `pdf-lib` + `fontkit` (rapports PDF UTF-8), exports JSON & CSV |
| Traçabilité & FinOps | Journal d’audit chaîné `SHA-256`, estimation tokens/coût, plafond mensuel |
| Authentification & RGPD | Sessions opaques `HttpOnly`, 2FA optionnelle (TOTP + code e-mail), OAuth PKCE (Google / Microsoft), export Art. 20 & suppression/pseudonymisation Art. 17 |

Le détail du flux de données, des contrôles de sécurité et des limites connues est documenté dans [`docs/architecture.md`](./docs/architecture.md).

---

## Synthèse honnête du mini-benchmark local

Un mini-benchmark reproductible a été exécuté localement sur **8 contrats B2B fictifs en français** (1 à 2 pages chacun, **extraits à numérotation d’articles non continue**) :

- **6 contrats à risque** regroupant **19 clauses connues** (7 clauses RGPD / transferts hors UE et 12 clauses commerciales : reconduction tacite abusive, responsabilité asymétrique, cession de PI excessive, pénalité de résiliation) ;
- **2 contrats équilibrés** servant de témoins de faux positifs (`BENCH-07` et `BENCH-08`, 0 clause à risque attendue) ;
- **26 fausses données personnelles** insérées (9 e-mails, 8 téléphones FR, 9 noms de personnes).

> **Barème FinOps** : les estimations de coût ci-dessous reposent sur un **barème estimatif local par défaut, non contractuel** (`0,25 € / 1M` tokens entrée, `1,00 € / 1M` tokens sortie incluant les `thoughtsTokens`).  
> Les annotations **VP / FN / FP** ont été réalisées manuellement à partir des constats bruts générés.

### Comparatif des modèles testés

| Run | Modèle demandé → retourné | Contrats réussis | Latence (moy. / min / max) | `thoughtsTokens` moy. | Coût estimé cumulé | Clauses détectées (annotation manuelle) |
|---|---|---:|---|---:|---:|---|
| Principal | `gemini-3.5-flash` → **`gemini-3.6-flash`** | **8 / 8** (0 timeout) | `43,17 s` (`29,37`–`78,51 s`) | `2 265` | `0,027060 €` (~`0,0034 €` / contrat) | **`11 / 19 (57,9 %)`** (**`7 / 7` RGPD & transferts** vs **`4 / 12` commerciales**) ; précision : **`10/10` constats hors `INFO`**, ou **`10/11` (`90,9 %`)** en comptant un constat `INFO` mineur sur `BENCH-07` comme faux positif |
| Comparatif | `gemini-helium` | `2 / 4` appels (**2 timeouts**) | `67,26`–`84,76 s` sur les 2 OK | `5 134` | `0,018616 €` *(2 OK, hors timeouts sans `usageMetadata`)* | **`6 / 6`** sur `BENCH-01`–`BENCH-02`, mais timeouts à `85 s` (`BENCH-02`) et `120 s` (`BENCH-03`) |
| Sonde rapide | `gemini-3.5-flash-lite` | **`0 / 2` (`2 HTTP 503` successifs)** | `1,11`–`1,42 s` | n/a | `0,000000 €` (0 token) | Indisponibilité temporaire côté API lors des essais |

> **Note sur le CSV** : le 1er timeout `BENCH-02` à `85 s` (`gemini-helium`) et les `2` essais `HTTP 503` sur `gemini-3.5-flash-lite` ne figurent pas dans [`benchmarks/results-summary.csv`](./benchmarks/results-summary.csv), qui contient exactement **11 lignes** (`8` `flash_run` + `3` `helium_comparative`).

### Enseignements principaux

1. **Écart net entre conformité RGPD et risque commercial (`gemini-3.6-flash`)** : le prompt système actuel étant fortement orienté conformité documentaire européenne, le modèle a capté **`7/7` clauses RGPD / transferts hors UE**, mais seulement **`4/12` clauses purement commerciales** — soit **`11 / 19 (57,9 %)`** au total (reconductions tacites abusives, pénalités de résiliation, certains déséquilibres de responsabilité/PI). Sur les constats générés, la précision atteint **`10/10` hors `INFO`**, ou **`10/11` (`90,9 %`)** en comptant un constat `INFO` mineur sur `BENCH-07` comme faux positif.
2. **Compromis latence / exhaustivité** : `gemini-helium` s’est montré nettement plus exhaustif sur les 2 premiers contrats (`6/6`), mais son raisonnement interne (`4 495`–`5 773` `thoughtsTokens`) l’a fait dépasser les plafonds de `85 s` puis `120 s` (2 timeouts sur 4 appels).
3. **Masquage PII déterministe (`17 / 26`)** :
   - E-mails : **`9 / 9`** masqués ;
   - Numéros de téléphone français : **`8 / 8`** masqués ;
   - Noms propres de personnes : **`0 / 9`** masqués (les règles regex actuelles ne remplacent pas un modèle NER).
4. **Détection de cohérence rédactionnelle** : sur `BENCH-02`, qui contenait une vraie divergence entre son sous-titre et son article 1, **`gemini-helium`** a correctement signalé l’incohérence. Les 2 contrats témoins équilibrés n’ont déclenché aucun constat bloquant ou majeur injustifié.

Les métriques agrégées anonymisées (sans texte brut de contrat ni donnée nominative) sont disponibles dans [`benchmarks/results-summary.csv`](./benchmarks/results-summary.csv).

---

## Contenu de ce dépôt vitrine

- `README.md` — présentation synthétique, stack, résultats honnêtes et avertissements
- `docs/architecture.md` — diagramme Mermaid du pipeline, sécurité/RGPD et limites connues
- `snippets/pii-masking.example.ts` — extrait autonome et commenté illustrant le masquage PII par regex
- `benchmarks/results-summary.csv` — tableau agrégé des métriques du mini-benchmark (0 donnée sensible)
- `LICENSE` — droits réservés (`All Rights Reserved — Showcase only`)

---

## Licence & contact

Tous droits réservés — consultation et évaluation portfolio uniquement (`All Rights Reserved — Showcase only`).  
Pour toute question technique ou démonstration complète : <https://www.linkedin.com/in/nima-farzad-609470404>.
