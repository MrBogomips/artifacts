# Risk board model (`<name>.risks.json`)

One JSON object. `meta.title` and the list `risks` are required; the list may be empty. In the shapes below `?` marks
an optional field. Ids are short strings of letters, digits, `.`, `_`, `-`, unique within their list. Dates
are `YYYY-MM-DD`. Unknown fields are kept and ignored. Texts hold no markup. Score and level are computed:
never write them in the model.

## Fields

| Path | Type | Notes |
|---|---|---|
| `meta.title` | string, **required** | page title |
| `meta.project` | string | shown under the title |
| `meta.lang` | `it` \| `en` | language of the page; default `it` |
| `meta.date` | date | the day the register describes; a review before it is overdue |
| `meta.scale` | 3 to 10 | highest probability and impact; default 5, the lowest is always 1 |
| `meta.levels` | `{medium?, high?}` | the lowest score of each level; default 0.3 and 0.6 of the highest score, rounded up (8 and 15 on a scale of 5) |
| `meta.notes` | string[] | shown in the Info tab |
| `categories[]` | `{id, name}` | optional. With it, a risk's `category` is one of these ids; without it, free text |
| `risks[]` **required** | see below | |

Risk: `{id, type, risk, title?, category?, probability, impact, targetProbability?, targetImpact?, strategy?, response?, owner?, status, raised?, review?}`

- `type` **required**: `threat` or `opportunity`.
- `risk` **required**: the full statement, cause, event and effect. `title`: a short name for the matrix and the lists.
- `probability`, `impact` **required**: whole numbers from 1 to the scale. `targetProbability`,
  `targetImpact`: what the response aims at; the one not given stays as it is now.
- `strategy`: for a threat `avoid`, `mitigate`, `transfer`, `accept`, `escalate`; for an opportunity
  `exploit`, `enhance`, `share`, `accept`, `escalate`.
- `response`: the actions, or what happened. `owner`: a person or a role.
- `status` **required**: `open`, `occurred` (it happened and is being handled) or `closed` (kept in the
  register, not on the matrix).
- `raised`, `review`: dates.

## From a risk register table

A register in Markdown (`RISKS.md`) maps column by column: `Scale: 1-5` to `meta.scale` 5; `ID`, `Type`,
`Risk`, `Category`, `Probability`, `Impact`, `Strategy`, `Response`, `Owner`, `Status`, `Raised` and `Review`
to the fields of the same name; empty cells are left out. `Score` and `Last reviewed` are not copied. A scale that does not start
at 1 does not fit: ask the user.

## What the validator says

Errors (no page): a missing required field, a repeated id, a value outside its list or the scale, a strategy
that does not fit the type, an unknown category, a `risk`, `title`, `category`, `response` or `owner` over 2000 characters, an unreal date, thresholds out of order, markup.
Warnings (page drawn, also listed on the page under "To decide"):

- an open threat of high level with no response, or no owner;
- a review date before `meta.date`, on a risk that is not closed;
- an open risk with no strategy;
- a target no better than the current score (not lower for a threat, not higher for an opportunity);
- a high threat, not closed, whose strategy is `accept`;
- an occurred risk with no response.

## What the person changes on the page

Every field of a risk but `id`, `type` and `raised`. On the matrix a risk dragged to another cell takes its
probability and impact. They add and remove risks; a new one is `open`, raised on `meta.date`,
and its id continues the model's series (after `R-002` comes `R-003`).

## Example

```json
{
 "meta": {"title": "Rischi del portale", "project": "Portale prenotazione sale", "lang": "it", "date": "2026-12-18"},
 "categories": [{"id": "dip", "name": "Dipendenze"}, {"id": "tec", "name": "Tecnico"}],
 "risks": [
  {"id": "R-001", "type": "threat", "title": "Ambiente di prova instabile", "risk": "Se l'ambiente di prova del fornitore resta instabile, i test di integrazione slittano.",
   "category": "dip", "probability": 4, "impact": 4, "targetProbability": 2, "strategy": "mitigate",
   "response": "Stub locale e verifica settimanale con il fornitore.", "owner": "Alice", "status": "open", "raised": "2026-10-01", "review": "2027-01-08"},
  {"id": "R-002", "type": "opportunity", "title": "Design system condiviso", "risk": "Se il design system viene adottato, il sito ne riusa i componenti.",
   "category": "tec", "probability": 2, "impact": 4, "strategy": "enhance", "response": "Demo alla prossima review.", "owner": "Bo", "status": "open"}
 ]
}
```
