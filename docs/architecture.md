# Architecture, sécurité & limites connues

Ce document décrit de façon synthétique le pipeline technique de **Verso** (PoC arrêté à **0 €/mois**), ses garanties de sécurité/RGPD et ses limites actuelles.

---

## 1. Flux de traitement documentaire

```mermaid
flowchart TD
  A["PDF B2B uploadé (max 10 Mo)"] --> B["Extraction texte & contrôle qualité (unpdf)"]
  B --> C["detectPromptInjection (4 heuristiques regex)"]
  C --> D["Masquage PII par regex (email, tel FR, IBAN, SIRET)"]
  B --> E["Stockage objet privé — PDF original (accès proxifié, 0 URL publique)"]
  D --> F["Orchestrateur IA (Gemini API cloud ou Ollama local)"]
  F --> G["Validation stricte des citations & garde-fous déterministes"]
  G --> H["Suivi FinOps (tokens, coût estimé, plafond mensuel)"]
  G --> I["Journal d'audit chaîné SHA-256"]
  H --> J["Revue humaine obligatoire (HITL)"]
  I --> J
  J --> K["Exports sécurisés : PDF exécutif / JSON / CSV"]
```

### Points clés du pipeline

- **Extraction & ancrage** : chaque paragraphe extrait reçoit un identifiant stable (`DOC-§page.bloc`). Toute affirmation générée par l’IA dont la référence de paragraphe est absente ou inventée est rejetée côté serveur avant stockage.
- **Défense avant envoi IA** : le texte est d’abord scanné par `detectPromptInjection` (4 motifs regex FR/EN), puis filtré par masquage regex des coordonnées détectables avant d’être transmis au fournisseur IA.
- **Contrôle de coût (FinOps)** : chaque appel enregistre le nombre de tokens (`prompt`, `candidates`, `thoughts`) et calcule un coût estimé au barème configuré pour bloquer les dépassements de plafond mensuel.
- **Intégrité du journal** : les événements sensibles (import, analyse, décision humaine, export) sont enregistrés dans un journal chaîné par empreinte `SHA-256` vérifiable.
- **Validation humaine (HITL)** : les constats bloquants bloquent l’export tant qu’aucune décision humaine signée n’est consignée.

---

## 2. Sécurité & conformité RGPD

- **Isolation multi-tenant & RBAC** : cloisonnement systématique par organisation sur les dossiers, documents, constats, exports et journaux d’audit, avec contrôle des rôles (`admin`, `auditeur`, `lecteur`).
- **Sessions & durcissement HTTP** :
  - cookies de session opaques (`HttpOnly`, `SameSite=Lax`, `Secure` en production) ;
  - en-têtes CSP stricts (`helmet`, blocage `frame-ancestors 'none'` en production) et vérification CSRF `Origin`/`Referer` sur les routes mutatives ;
  - limitation de débit par IP et par compte, concurrence bornée pour les uploads mémoire et la génération PDF.
- **Authentification multi-options** :
  - vérification d’e-mail par code à 6 chiffres (haché en base) à l’inscription ;
  - double authentification (2FA) **optionnelle** par utilisateur : TOTP (chiffré au repos avec clé dédiée) et/ou code e-mail, avec codes de secours hachés à usage unique ;
  - connecteur OAuth PKCE côté serveur (Google et Microsoft / Entra ID) sans stockage de jeton long terme dans le navigateur.
- **Stockage documentaire privé** : aucun lien public n’est généré ; les téléchargements passent exclusivement par le serveur applicatif après vérification de session, de tenant et d’en-têtes (`X-Content-Type-Options: nosniff`, `Content-Disposition`).
- **Droits RGPD intégrés dans l’interface** :
  - **Article 20 (portabilité)** : export JSON structuré des données du compte (excluant mots de passe, empreintes et facteurs MFA) ;
  - **Article 17 (effacement)** : suppression avec pseudonymisation préservant la cohérence des journaux d’audit, ré-authentification requise (mot de passe ou confirmation textuelle + 2FA si active) et garde-fou empêchant la suppression du dernier administrateur.

---

## 3. Limites connues (documentées honnêtement)

1. **`thinkingBudget` non exposé** : le connecteur IA actuel ne transmet pas de plafond de raisonnement interne (`thinkingConfig` / `thinkingBudget`). Sur des modèles à raisonnement étendu (`gemini-helium`), la consommation de `thoughtsTokens` peut dépasser les délais réseau classiques (timeouts observés à `85 s` et `120 s`).
2. **Noms propres non masqués (absence de NER)** : le pré-traitement déterministe s’appuie sur des regex (e-mail, téléphone FR, IBAN, SIRET). Il a masqué **`17/26`** données du benchmark (`9/9` e-mails, `8/8` téléphones), mais **`0/9` noms propres**. L’ajout d’un module NER local (français) est une amélioration identifiée pour une future itération.
3. **Détection d’injection limitée à 4 regex** : `detectPromptInjection` constitue uniquement un premier filet lexical (contournement d’instructions, forçage de verdict conforme, demande d’exfiltration de consigne système, balises de rôle). Les **injections sémantiques**, reformulations, obfuscations ou attaques indirectes multi-phrases ne sont **pas auditées** par ces règles.
4. **Biais RGPD du prompt système** : sur le benchmark `gemini-3.6-flash`, la couverture est de **`7/7`** sur les risques RGPD / transferts hors UE contre **`4/12`** sur les clauses purement commerciales (reconduction tacite abusive, pénalités de résiliation, certains déséquilibres de responsabilité/PI). Une grille métier dédiée au droit des contrats B2B améliorerait le rappel commercial.
5. **Barème FinOps par défaut non contractuel** : les coûts affichés dans le PoC sont calculés à partir de taux estimatifs locaux configurables (à remplacer par la grille tarifaire contractuelle du fournisseur en production).
6. **Résidence des données IA selon le mode** : tant que le mode API développeur cloud est actif, le PoC ne revendique pas un traitement « 100 % UE » ; le basculement vers un point de terminaison régional européen dédié (ou un modèle local via Ollama) reste prévu pour un usage réglementé.
