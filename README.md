# Copy Desk
**HackOrbit 2027 · Problem 03: Five sources, one claim**

An editor workbench for verifying Riverloom's water-use headline against primary records available at each deadline. All sources and figures are fictional. The example publication labels and intermediate citation links illustrate the relationship specified by the prompt: all five reports trace to the East pilot.

## Run it

- **Quick preview:** open `Copy-Desk-Offline.html` directly in a browser. All three editions, four presets, the source trail, and the records ledger work without a server. The preview does not simulate AI.
- **Live AI:** Node.js 22+, Ollama running locally and the `qwen2.5:7b` model available. If needed: `ollama pull qwen2.5:7b`. Run `npm start` and open <http://127.0.0.1:4178/>. No npm dependencies, external data, or API key. Set `PORT` or `OLLAMA_MODEL` to override the defaults.

## 90-second demo

1. Start at **08:50** with the original headline. West is missing. East's water per metre fell **40%** (50 → 30 L/m), but East's total rose **20%** (5,000 → 6,000 L).
2. Click **08:50** to open its reports, then select **Newsletter**: it leads back through an article and the press release to the same East pilot. The university check corroborates only East output; it does not independently confirm water use.
3. Switch to **08:56**: with West's log, company total falls **20%** (20,000 → 16,000 L).
4. Switch to **08:59**: the correction supersedes West's old log, even though the old file is still online and more cited. Company total falls **5%** (20,000 → 19,000 L). In the **08:59** popup, expand both West records.
5. In the live app, press **Check headline** on “East mill required 40% less water for each metre woven.” See the local model classify the paraphrase, and the code verify it. Try **Company efficiency**: West's output is missing, so the company-wide litres/metre claim is not verifiable.
6. At **08:50** with the original headline, open the **08:50** popup and then **What if you only read the reports?** That run uses the same model without logs, lineage or corrections; the actual response is displayed, never scripted. It can disagree or express uncertainty. The grounded verdict remains independently inspectable.

## Design and boundaries

The model proposes only the claim's scope, metric, period and signed percent. It is not given the ledger and does not calculate or decide the grounded verdict. The audit engine validates the output shape, resolves source lineage and supersession, computes normalized values, and abstains for missing evidence or unsupported periods. The visible “Evaluated” line lets the editor check what the model understood. This is a Riverloom-specific pilot, not an open-web fact checker or a guarantee of perfect natural-language interpretation.

`npm test` exercises official case arithmetic, evidence availability, corrections, source roots, unknown scope/period handling, and the HTTP surface. `node preview.mjs` regenerates the static preview.

## Public demo

- [Interactive preview](https://jjjhenriksen.github.io/hackorbit-copy-desk/) — runs the evidence workflow in the browser with preset headlines; no model or key is required.
- [Demo video](https://jjjhenriksen.github.io/hackorbit-copy-desk/demo.html) — shows the local model running on both the reports-only comparison and a rewritten headline.

The hosted preview intentionally does not expose a public inference endpoint. To check arbitrary headlines with the model, use the local setup above.
