<img src="assets/icon.svg" width="64" height="64" alt="">

# software-factory

Une extension et un skill qui mènent un projet logiciel de la première idée à une version en ligne surveillée, sans vous obliger à connaître les étapes ni à appeler le bon skill vous-même.

Tapez `/software-factory`. Le skill tient un seul entretien de départ (idée, utilisateurs, taille, mode, stack, façon de travailler, sous-modèles, skills à installer), propose une taille, puis parcourt le cycle : idée → produit/UX → architecture/données → plan → construction → qualité → sortie → exploitation. Chaque étape est écrite dans `docs/software-factory.md` avec sa preuve : un nouveau chat, un autre agent ou une exécution planifiée reprend le projet là où il s'est arrêté.

## Ce qu'il fait

- Couvre tout le cycle et allège ou écarte des étapes selon la taille du projet.
- Pose toutes les questions une seule fois au départ, avec une réponse recommandée à chacune, et finit par un seul « go ».
- Utilise les skills existants comme des briques : chacun est appelé par son nom, jamais recopié, modifié ni redistribué. Si une brique manque, la fiche de la phase porte une liste de repli.
- Note les décisions (`Ruling Rn : décision — pourquoi — coût si faux`), les scénarios d'acceptation, les leçons et les preuves dans le fichier de suivi.
- Reprend un projet existant en lisant le dépôt, en cochant ce que le code prouve et en listant le reste comme manquant.

## Installation

Dans Claude Code :

```text
/plugin marketplace add SierraHotel75/software-factory
/plugin install software-factory@software-factory
```

Depuis une copie locale du dépôt :

```text
git clone https://github.com/SierraHotel75/software-factory.git
/plugin marketplace add /chemin/vers/software-factory
/plugin install software-factory@software-factory
```

Lancez ensuite un projet avec `/software-factory`.

Codex lit le même dépôt : `.codex-plugin/plugin.json` et `.agents/plugins/marketplace.json` décrivent l'extension pour lui. Ajoutez le dépôt, ou la copie locale, comme place de marché de plugins, puis installez `software-factory`.

## Modes

| Mode | Quand il s'arrête pour vous |
|---|---|
| A. Portes | Après l'idée, après produit/UX, après architecture + plan, avant la sortie. Entre les portes, il avance seul et note ses décisions. |
| B. Continu | Une question à la fois, chacune avec une recommandation et une courte explication. « oui » accepte la recommandation. |
| C. Autonome | Entretien de départ, puis il tranche et note chaque décision : `Ruling Rn : décision — pourquoi — coût si faux`. Après le « go », il ne pose plus de question. |

Le mode peut changer à tout moment sur demande.

## Tailles

| Taille | Repère |
|---|---|
| S, outil | Usage personnel ou petit cercle, pas de données sensibles |
| M, produit public | Inconnus, comptes ou données d'utilisateurs, mis en ligne |
| L, grande échelle | Grosse base, fort trafic, argent ou données sensibles en volume |

La taille est revue à chaque porte et dès que le périmètre change. Certains déclencheurs ne font pas monter la taille mais rendent obligatoires des étapes précises : les données personnelles d'autres personnes, les paiements, une ouverture au public, ou la dépendance aux conditions d'un tiers.

## Une courte session

```text
Vous : /software-factory Un petit outil qui renomme mes photos d'après leur date EXIF.

Skill : Entretien — taille S, mode B, stack Node, façon de travailler mixte (vous gardez les messages).
        Chaque question a une réponse recommandée ; répondez « go » pour tout accepter.
Vous : go

Skill : Étape 1 sur 20 — S01 Idée : problème, utilisateur, go/no-go.
        Preuve : docs/idea.md, validé à la porte.
        Prochaine action : S02 vérification juridique (allégée), puis S03 périmètre.
```

## Briques tierces

L'extension référence les skills ci-dessous ; elle ne les fournit, ne les copie et ne les redistribue jamais. Chaque installation demande votre accord, un skill à la fois. Quand une brique est absente, la liste de repli de la phase couvre le besoin, et un skill sans source publique n'est pas listé ici.

| Source | Skills | Installation |
|---|---|---|
| <https://github.com/mattpocock/skills> | `grilling`, `domain-modeling`, `grill-with-docs` | `npx skills@latest add mattpocock/skills` |
| <https://github.com/ghaida/intent> | `investigate`, `strategize`, `intent`, `journey`, `wireframe`, `organize`, `articulate`, `include`, `localize`, `specify`, `blueprint`, `evaluate`, `fortify`, `measure` | `npx skills add ghaida/intent --all` |
| <https://github.com/mvanhorn/last30days-skill> | `last30days` | `npx skills add mvanhorn/last30days-skill -g` |
| <https://github.com/firecrawl/cli> | `firecrawl-search`, `firecrawl-developer-index`, `firecrawl-monitor` | `npx -y firecrawl-cli@latest init -y` |
| <https://github.com/zubair-trabzada/ai-sales-team-claude> | `sales-icp`, `sales-competitors` | Voir les instructions d'installation sur https://github.com/zubair-trabzada/ai-sales-team-claude |
| <https://github.com/obra/superpowers> | `brainstorming`, `writing-plans`, `subagent-driven-development`, `test-driven-development`, `systematic-debugging`, `using-git-worktrees`, `dispatching-parallel-agents`, `executing-plans`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch` | `/plugin install superpowers@claude-plugins-official` |
| <https://github.com/pbakaus/impeccable> | `impeccable` | `npx impeccable install` |
| <https://github.com/Nutlope/hallmark> | `hallmark` | `npx skills add nutlope/hallmark -g` |
| <https://github.com/emilkowalski/skills> | `prototype`, `pick-ui-library`, `mobile-native`, `animate`, `write-swift`, `break-ui`, `review-animations`, `animation-performance` | `npx skills@latest add emilkowalski/skills` |
| <https://github.com/heydamir/unslop> | `unslop` | `claude plugin install unslop --marketplace heydamir/unslop` |
| <https://github.com/Graphify-Labs/graphify> | `graphify` | `uv tool install graphifyy && graphify install` |
| <https://github.com/haydenschmitty/floorplan> | `floorplan` | `claude plugin marketplace add haydenschmitty/floorplan && claude plugin install floorplan@floorplan` |
| <https://github.com/elementalsouls/Claude-BugHunter> | `bug-bounty`, `triage-validation` | `/plugin marketplace add elementalsouls/Claude-BugHunter && /plugin install claude-bughunter@elementalsouls` |
| <https://github.com/cloudflare/security-audit-skill> | `security-audit` | `npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit` |
| <https://github.com/trailofbits/skills> | `supply-chain-risk-auditor` | `/plugin marketplace add trailofbits/skills && /plugin install supply-chain-risk-auditor@trailofbits` |
| <https://github.com/DietrichGebert/ponytail> | `ponytail`, `ponytail-review`, `ponytail-audit` | `/plugin marketplace add DietrichGebert/ponytail && /plugin install ponytail@ponytail` |
| <https://github.com/vercel-labs/agent-browser> | `agent-browser` | `npm install -g agent-browser && agent-browser install` |
| <https://github.com/langfuse/skills> | `langfuse` | `npx skills add langfuse/skills --skill "langfuse"` |
| <https://orca.dev> | `orchestration`, `orca-cli` | `Install the Orca app (https://orca.dev/download); the skill ships with it.` |
| <https://www.npmjs.com/package/orcacompass> | `orcacompass` | `npm install -g orcacompass` |

### floorplan

`floorplan` est la seule brique obligatoire, et elle est verrouillée : elle dessine une carte interactive du code, ou du spec avant que le code existe. Elle demande Node 18+ et Claude Code ou Codex. Le skill propose de l'installer ; vous pouvez refuser, et l'étape est alors notée écartée avec la raison. Elle ne publie jamais de carte et n'inscrit jamais par e-mail sans votre accord. Quand un projet se termine, le skill met la carte à jour et propose de l'ouvrir ; rien ne s'ouvre, ne se publie ni ne s'inscrit par e-mail sans votre accord, et une exécution non surveillée donne seulement le chemin local de la carte.

## Vos propres briques

Les briques fournies sont une base recommandée. Ajoutez vos propres skills par-dessus, pour tous les projets ou pour un seul :

- Pour tous vos projets, créez `~/.software-factory/bricks.json`. Les ids ajoutés commencent par `my-`, et `{"local": true}` désigne un skill installé sur cette machine.
- Pour un projet, utilisez `docs/bricks.json` dans ce projet. Les entrées du projet l'emportent sur celles du fichier personnel.

Le skill lit les valeurs par défaut, puis le fichier personnel, puis le fichier du projet. Un fichier personnel invalide est signalé et ignoré, et le fichier du projet s'applique quand même.

## Modifier les briques à la main

`docs/bricks.json`, dans votre projet, ajoute, déplace ou désactive des briques pour ce projet ; le skill le lit à chaque phase. Le fichier personnel `~/.software-factory/bricks.json` a la même forme pour tous vos projets. Sans Node, ou si vous préférez l'éditer vous-même, gardez-le valide :

```json
{
  "version": 1,
  "add": [
    {
      "id": "my-extra-skill",
      "skill": "example-skill",
      "phase": "build",
      "moment": "during",
      "mandatory": false,
      "when": "when a batch needs the capability this skill covers",
      "source": {
        "url": "https://github.com/owner/repo",
        "install": "npx skills add owner/repo --skill example-skill"
      }
    }
  ]
}
```

- Les entrées `add` utilisent exactement `id`, `skill`, `phase`, `moment`, `mandatory`, `when` et `source` ; une source est `{url, install}` avec une URL `https`, `{builtin}`, ou `{local: true}` pour un skill présent dans le projet ou, dans le fichier personnel, installé sur cette machine.
- `move` associe un id de brique connu à `{phase, moment}` ; `disable` liste des ids de briques connus. Dans un fichier de projet, un id `my-` inconnu est ignoré pour que le fichier reste utilisable par un coéquipier qui n'a pas cette brique personnelle.
- N'écrivez jamais `locked`, et ne déplacez ni ne désactivez une brique verrouillée comme `floorplan`.
- Un fichier invalide est signalé et jamais écrasé : un fichier personnel invalide est ignoré et le projet s'applique quand même ; un fichier de projet invalide retombe sur les couches inférieures.

## Éditeur visuel des briques

Pour voir les mêmes fichiers dans un navigateur, lancez `node skills/software-factory/scripts/editor.mjs <projet>` et ouvrez l'URL affichée ; le jeton après `#` est obligatoire. La page montre les phases dans l'ordre du cycle, permet de glisser les briques ou d'utiliser un menu « move to » au clavier, et propose Save, Disable et Remove. Un sélecteur de portée choisit « This project » (`docs/bricks.json`) ou « All my projects » (`~/.software-factory/bricks.json`). Elle n'écoute que sur `127.0.0.1` et n'écrit que le fichier choisi lorsque vous pressez Save. Sur un nouveau projet, le skill propose d'ouvrir cette page dans son tout premier message, et seulement après un oui ; l'offre n'est pas répétée lors d'une reprise ni d'une exécution non surveillée.

## Prérequis

Node 18 ou plus récent exécute `skills/software-factory/scripts/bricks.mjs`. La commande `npx skills find` de l'éclaireur demande Node 22.20 ou plus récent. Il n'y a aucune dépendance npm. Sans Node, le skill fonctionne quand même, avec `bricks.json` modifié à la main. Lancez les tests avec `node --test`.

## Garde-fous

Dans tous les modes et toutes les façons de travailler, le skill ne fait rien de ce qui suit sans votre accord explicite :

- pousser, publier, fusionner dans la branche principale, payer ou envoyer quoi que ce soit ;
- lever ces garde-fous, y compris par une brique, un « go » ou un Ruling ;
- lancer une opération destructive sur des données ou une migration en production sans confirmation.

Un test d'intrusion ne couvre que votre propre application ou un environnement de test qui vous appartient, jamais la production sans accord explicite, et aucun code ne part vers un service cloud externe sans accord. Il travaille sur une branche dédiée (facultative en taille S), ne déclare rien fait sans preuve, et envoie un message par étape franchie, prochaine action en premier, sous la forme « étape N sur M ».

## Licence

MIT, voir [LICENSE](LICENSE).
