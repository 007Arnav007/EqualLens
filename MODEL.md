# EqualLens operation model

The model predicts a calculation from an English question. It never infers a disability or grades a student. Use the selector to correct it. It does not certify an exam as fair.

## Training

- 105,000 generated prompts, 15,000 per class, from train.py with seed 8. These are combinations of templates, nouns, years and prefixes. Many combinations collapse to identical features. They are not independent examples of real student language.
- 2,984 external question records extracted from the first 100,000 lines of [TabMWP training JSON](https://github.com/lupantech/PromptPG/blob/main/data/tabmwp/problems_train.json). Weak supervision maps keyword cues to a calculation or the review class. No instructor labels were available for these operations. Weight 3 for each external record, 1 for generated prompts.
- Binary vocabulary features, linear one-vs-rest SGD logistic classifier, scikit-learn 1.5.2. Plain JSON coefficients are embedded in web/model.js. The Python service uses the weights for audits. The browser exposes the raw classifier in the model report. Explicit cues and ambiguity rules guard the suggestion on the server. Margins are score differences, not calibrated confidence.
- Classes: maximum category, minimum category, signed percent change, absolute difference, mean, sum, review. Unknown operations, unsupported phrasing and multiple objectives should be checked manually.
- RapidOCR is a separate pretrained model. No OCR fine-tuning took place. The description checks combine rules with a separate wording model. The alternative dataset search is algorithmic. The data do not train answerability or accessibility judgements.

## Evidence

3,500 synthetic evaluation prompts with separate patterns and seed 25 produced macro F1 0.993 rounded, for raw classification only. Shared keywords and structure make this an easy test. The model report displays per-class scores. The original 400 description cases remain regression checks.

A small external screen used the first 55 questions in the official test split. The AI coding assistant assigned approximate operation labels after inspecting question excerpts. Of these, 44 were marked review and 11 mapped to a supported operation. The model matched 50/55 (9/11 supported, 41/44 review). With decision rules it matched 52/55 (10/11 supported, 42/44 review). A constant review baseline matches 44/55. This convenience sample has no independent adjudication, and does not establish extraction, accessibility, or mathematical accuracy in general.

## Reproduction

Obtain the original dataset under its terms. With Python 3.11 and the repository dependencies:

~~~sh
python train.py /path/to/problems_train.json
python evaluate.py /path/to/problems_test.json
python benchmark.py
~~~

Running train.py without a file creates synthetic-only weights. Back up web/model.js before experimenting. Re-evaluate before replacing published results. The app's narrative metrics describe the shipped version.

## Attribution and use

TabMWP by Pan Lu and collaborators, [PromptPG, ICLR 2023](https://github.com/lupantech/PromptPG), *Dynamic Prompt Learning via Policy Gradient for Semi-structured Mathematical Reasoning*. [Dataset terms: CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Modifications consist of extracting question wording, assigning heuristic labels and fitting classifier parameters. The shipped model weights are shared under the same noncommercial share-alike terms. No raw TabMWP corpus is distributed here. For commercial work, retrain with appropriately cleared data.

Further reading: [W3C complex images](https://www.w3.org/WAI/tutorials/images/complex/), [MIT Olli](https://vis.csail.mit.edu/pubs/olli/), [NC State assessment guidance](https://teaching-resources.delta.ncsu.edu/ai-as-an-accessiblity-assistant/), [scikit-learn evaluation pitfalls](https://scikit-learn.org/stable/common_pitfalls.html).

## Experimental description screening

Run python disclosure.py to reproduce the development evaluation. This second model is fitted locally once per server process at first use. It uses a linear support vector classifier over word and character TF-IDF plus hand-authored semantic cue features. The fixed set contains 168 English descriptions, two variants per wording family, with 12 families in each of six calculation categories and a neutral class. Training data are authored examples, not user content or real student data.

Four-fold grouped cross-validation keeps the two close variants together. Initial macro F1 was 0.510. After adding cue features, the same development split reached 0.905. Of 137 non-neutral predictions above a 0.35 decision score, 132 matched the authored class. This threshold is not a probability. Vocabulary and features were designed using these examples. No external evaluation of this model has been done. These results do not measure end-to-end leakage detection.

After source mismatch and explicit rule checks, a matching predicted conclusion can route a description to teacher review. It cannot issue a pass. The original question classifier is separate. The service must be available for a verdict.
