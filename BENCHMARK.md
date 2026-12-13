**English** | [한국어](BENCHMARK.ko.md)

# Benchmark Report (`bridge-on-gemini`, formerly `gemini-agy-bridge`)

This report documents empirical measurements of **accuracy**, **Antigravity token savings**, and **total end-to-end wall time (real Chrome Gemini planning + local AGY execution)** for the split architecture combining **real Chrome `gemini.google.com/app` (Google AI subscription web chat · Planner)** with **local Antigravity CLI (`agy`, Executor)**.

- **Fairness criteria**: Both solo (`Antigravity Only`) and the bridge executor (`agy`) used the **exact same model and `--effort high`**. Solo runs were isolated with `/bridge off`, and every patch was graded automatically with the **hidden official `FAIL_TO_PASS` `pytest` suite** from `SWE-bench Lite`.
- **Real Chrome execution**: For the main 20-task benchmark, there was zero simulation — packed code context was sent to **an actual logged-in Chrome tab at `https://gemini.google.com/app`** (`via=chrome-native-autoconnect`) in a new chat, and Gemini's raw response was passed to `agy`. Total time includes **search/packing + Chrome Gemini inference + local AGY execution**.

---

## Executive Summary (Baseline: `Antigravity Only = 100` · Same `high` Effort on Both Sides)

| Benchmark Suite | Scope & Evaluation | Accuracy (Solo / Bridge) | AGY Output Token Index (Solo=100) | AGY Cumulative Context Index (Solo=100) | Total Wall Time (Planning + Execution) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Main: Real Chrome `gemini.google.com/app` · 20 Official SWE-bench Lite Tasks** | **3 OSS repos (83–1,610 `.py` files)** · Seaborn 3 + Flask 1 + SymPy 16 · same `high` · official `pytest` | **16/20 → 16/20 (`80.0%` identical)** | **`100 → 43.1`** (**-56.9%**, **2.32×** efficiency) | **`100 → 31.9`** (**-68.1%**, **3.14×** efficiency) | 222m 53s → **101m 13s (-54.6%, 2.20× faster)**<br>*(18 non-timeout pairs only: **-54.8%, 2.21×**)* |
| **Aux 1: 5 Practical Coding Tasks** | 1–3 files · 47 automated tests (uncapped) | 47/47 → **47/47 (`100%` identical)** | **`100 → 44.1`** (**-55.9%**, up to -69.2%) | **`100 → 79.7`** (-20.3%) | 13m 16s → **12m 59s (-2.1%)** |
| **Aux 2: 8-File Multi-Folder Commerce App (`low` Effort Comparison)** | 8 files · 10 automated tests (uncapped) | 10/10 → **10/10 (`100%` identical)** | `high` `100 → 76.5` (-23.5%)<br>`low` **`100 → 38.2`** (**-61.8%**) | — | `high` 284.1s → 315.2s<br>`low` **284.1s → 217.0s (-23.6%, speed `131`)** |

> **Key Takeaways from the Main 20-Task Real-Chrome Run (Same `high` Effort · Hidden Official `pytest`)**:
> - **0% accuracy loss**: `Antigravity Only` **16/20 (80.0%)** vs. **Real Chrome `gemini.google.com/app` Bridge 16/20 (80.0%)** — exact parity (on `pallets__flask-5063`, the bridge solved a bug that solo failed).
> - **2.3×–3.1× more work on the same `agy` quota**: Across the 18 completed JSON token pairs, `agy` output tokens dropped from **`674,362 → 290,896 (-56.9%, 2.32× efficiency)`**, and cumulative context dropped from **`38.32M → 12.21M (-68.1%, 3.14× efficiency)`**.
> - **Faster on 20 out of 20 tasks (2.20× average speedup)**: Even including real Chrome `gemini.google.com/app` response time (avg **40.1s**, avg **2,309 chars**), **total wall time fell from 222m 53s to 101m 13s — saving 2h 1m 40s (-54.6%)**. (Excluding the 2 solo runs that hit the 20-minute guard, the remaining 18 pairs were still **`-54.8%`, 2.21× faster**.)
> - **100% connection stability**: Across 20 consecutive calls, `chrome-native-autoconnect` succeeded **20/20 on the first try (0 errors, 0 extra clicks)**.

---

## Main Evaluation: Real Chrome `gemini.google.com/app` on 20 Official SWE-bench Lite Bugs (Same `high`)

Measured on **20** official `SWE-bench_Lite` tasks (`mwaskom/seaborn` ×3, `pallets/flask` ×1, `sympy/sympy` ×16) that passed pre-verification (failing on `base_commit` and passing with the official `gold patch`).

### Summary by Repository

| Repository (Scale) | Tasks | Accuracy (Solo / Real Chrome Bridge) | AGY Output Token Change | AGY Cumulative Context Change | Total Time Change |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`mwaskom/seaborn`** (145–153 `.py`) | 3 | **3/3 · 3/3 (100%)** | -20.9% | -39.0% | **-46.4%** |
| **`pallets/flask`** (83 `.py`) | 1 | 0/1 · **1/1 (PASS)** | **-69.7%** | **-79.7%** | **-55.8%** |
| **`sympy/sympy`** (1,610 `.py`) | 16 | 13/16 · 12/16 | **-62.2%** *(14 pairs)* | **-75.8%** *(14 pairs)* | **-56.5%** |
| **Total** | **20** | **16/20 · 16/20 (80.0% identical)** | **-56.9%** *(18 pairs)* | **-68.1%** *(18 pairs)* | **-54.6% (2.20× faster)** |

### Full 20-Task Results Table

> Every bridge run used `via=chrome-native-autoconnect` (real Chrome `gemini.google.com/app`). On `sympy__sympy-22840` and `sympy__sympy-21627`, the solo run hit the 20-minute runaway guard (`1,200.1s`) and emitted `0` JSON tokens; therefore, output and cumulative token totals are aggregated honestly across the **18 completed JSON pairs** only.

| # | Official SWE-bench Lite Task | Repo | `Antigravity Only` (`high`) | `Real Chrome Bridge` (`high`, Chrome + Exec) | AGY Token / Time Change |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 1 | `mwaskom__seaborn-3010` | seaborn | **PASS** · 641.0s · out 26,518 · ctx 1,611,383 | **PASS** · **153.3s** (Chrome 27.4s + exec 122.5s) · out **6,897** · ctx **142,873** | out **-74.0%** · ctx **-91.1%** · time **-76.1%** |
| 2 | `mwaskom__seaborn-3407` | seaborn | **PASS** · 595.7s · out 17,356 · ctx 1,638,384 | **PASS** · **448.7s** (Chrome 60.5s + exec 384.0s) · out 20,413 · ctx **1,221,241** | out +17.6% · ctx **-25.5%** · time **-24.7%** |
| 3 | `mwaskom__seaborn-3190` | seaborn | **PASS** · 1,206.5s · out 57,647 · ctx 4,983,623 | **PASS** · **707.6s** (Chrome 28.7s + exec 675.5s) · out **52,977** · ctx **3,656,209** | out -8.1% · ctx **-26.6%** · time **-41.3%** |
| 4 | `pallets__flask-5063` | flask | FAIL · 889.2s · out 79,320 · ctx 2,655,538 | **PASS** · **392.9s** (Chrome 34.5s + exec 357.3s) · out **24,067** · ctx **539,117** | out **-69.7%** · ctx **-79.7%** · time **-55.8%** |
| 5 | `sympy__sympy-20590` | sympy | **PASS** · 170.7s · out 5,499 · ctx 518,831 | **PASS** · **114.2s** (Chrome 41.2s + exec 71.1s) · out **1,595** · ctx **106,498** | out **-71.0%** · ctx **-79.5%** · time **-33.1%** |
| 6 | `sympy__sympy-21614` | sympy | **PASS** · 336.0s · out 13,949 · ctx 1,595,964 | **PASS** · **123.6s** (Chrome 35.4s + exec 86.1s) · out **2,985** · ctx **172,765** | out **-78.6%** · ctx **-89.2%** · time **-63.2%** |
| 7 | `sympy__sympy-22714` | sympy | **PASS** · 570.9s · out 32,450 · ctx 2,274,049 | **PASS** · **237.3s** (Chrome 43.5s + exec 191.7s) · out **13,863** · ctx **584,629** | out **-57.3%** · ctx **-74.3%** · time **-58.4%** |
| 8 | `sympy__sympy-23262` | sympy | **PASS** · 265.6s · out 7,990 · ctx 695,771 | **PASS** · **173.1s** (Chrome 40.6s + exec 129.1s) · out **5,653** · ctx **283,045** | out **-29.2%** · ctx **-59.3%** · time **-34.8%** |
| 9 | `sympy__sympy-24066` | sympy | **PASS** · 806.0s · out 69,084 · ctx 2,826,861 | **PASS** · **254.6s** (Chrome 41.4s + exec 211.2s) · out **20,713** · ctx **445,659** | out **-70.0%** · ctx **-84.2%** · time **-68.4%** |
| 10 | `sympy__sympy-24213` | sympy | **PASS** · 310.1s · out 11,500 · ctx 970,106 | **PASS** · **87.3s** (Chrome 34.2s + exec 50.9s) · out **1,296** · ctx **79,334** | out **-88.7%** · ctx **-91.8%** · time **-71.8%** |
| 11 | `sympy__sympy-24909` | sympy | FAIL · 681.5s · out 48,791 · ctx 2,072,829 | FAIL · **293.1s** (Chrome 35.2s + exec 255.7s) · out **20,124** · ctx **710,954** | out **-58.8%** · ctx **-65.7%** · time **-57.0%** |
| 12 | `sympy__sympy-24152` | sympy | **PASS** · 239.4s · out 14,009 · ctx 553,315 | **PASS** · **116.4s** (Chrome 43.9s + exec 70.2s) · out **1,910** · ctx **111,738** | out **-86.4%** · ctx **-79.8%** · time **-51.4%** |
| 13 | `sympy__sympy-24102` | sympy | FAIL · 483.1s · out 26,168 · ctx 1,580,685 | FAIL · **242.9s** (Chrome 40.6s + exec 200.1s) · out **10,006** · ctx **423,411** | out **-61.8%** · ctx **-73.2%** · time **-49.7%** |
| 14 | `sympy__sympy-23191` | sympy | **PASS** · 1,151.2s · out 96,426 · ctx 4,672,546 | FAIL · **504.2s** (Chrome 46.9s + exec 455.0s) · out **30,235** · ctx **1,585,928** | out **-68.6%** · ctx **-66.1%** · time **-56.2%** |
| 15 | `sympy__sympy-23117` | sympy | **PASS** · 588.8s · out 32,551 · ctx 2,648,750 | **PASS** · **153.7s** (Chrome 31.5s + exec 120.5s) · out **8,385** · ctx **269,213** | out **-74.2%** · ctx **-89.8%** · time **-73.9%** |
| 16 | `sympy__sympy-22840` | sympy | FAIL · 1,200.1s *(20m guard abort, tokens not logged)* | FAIL · **469.7s** (Chrome 47.9s + exec 419.6s) · out 33,044 · ctx 1,381,191 | excluded from token sum · time **-60.9%** |
| 17 | `sympy__sympy-22005` | sympy | **PASS** · 757.2s · out 37,996 · ctx 1,688,222 | **PASS** · **366.3s** (Chrome 40.7s + exec 323.2s) · out **22,649** · ctx **467,721** | out **-40.4%** · ctx **-72.3%** · time **-51.6%** |
| 18 | `sympy__sympy-21847` | sympy | **PASS** · 236.7s · out 18,363 · ctx 481,544 | **PASS** · **89.0s** (Chrome 33.6s + exec 53.2s) · out **2,874** · ctx **114,678** | out **-84.3%** · ctx **-76.2%** · time **-62.4%** |
| 19 | `sympy__sympy-21627` | sympy | **PASS** · 1,200.1s *(patched just before 20m guard, tokens not logged)* | **PASS** · **645.1s** (Chrome 42.5s + exec 599.9s) · out 38,595 · ctx 2,424,046 | excluded from token sum · time **-46.2%** |
| 20 | `sympy__sympy-21612` | sympy | **PASS** · 1,043.7s · out 78,745 · ctx 4,853,443 | **PASS** · **500.4s** (Chrome 50.8s + exec 447.0s) · out **44,254** · ctx **1,294,565** | out **-43.8%** · ctx **-73.3%** · time **-52.1%** |
| — | **Total (20 tasks / 18 token pairs)** | **3 repos** | **16 / 20 (80.0%)** · 13,373.4s (222m 53s)<br>18 pairs out `674,362` · ctx `38,321,844` | **16 / 20 (80.0% identical)** · **6,073.4s (101m 13s)**<br>18 pairs out **`290,896`** · ctx **`12,209,578`** | **out -56.9% (2.32× efficiency)**<br>**ctx -68.1% (3.14× efficiency)**<br>**time -54.6% (2.20× faster)** |

---

## Auxiliary Benchmark 1: 5 Practical Coding Tasks (1–3 Files · 47 Automated Tests, Same `high`)

| Task (Tests) | Accuracy (Solo / Bridge) | AGY Output Tokens (Solo → Bridge) | AGY Cumulative Context (Solo → Bridge) | Total Time (Solo → Plan + Exec) |
| :--- | :---: | :---: | :---: | :---: |
| Pricing & Coupon Bugfix (8) | 8/8 · 8/8 | 4,142 → 2,752 (**-33.6%**) | 100,115 → 78,555 (-21.5%) | 146.1s → 128.1s (38.9s + 89.2s) |
| TTL-LRU Cache Implementation (10) | 10/10 · 10/10 | 10,271 → 3,164 (**-69.2%**) | 172,291 → 71,115 (**-58.7%**) | 186.6s → 150.5s (67.7s + 82.8s) |
| 3-File Log Analyzer (9) | 9/9 · 9/9 | 4,790 → 2,938 (**-38.7%**) | 108,335 → 108,517 (+0.2%) | 176.9s → 129.5s (45.1s + 84.4s) |
| 5-Field Cron Parser (10) | 10/10 · 10/10 | 9,465 → 3,735 (**-60.5%**) | 99,371 → 129,784 (+30.6%) | 140.2s → 212.1s (68.4s + 143.7s) |
| 2-File State Store (10) | 10/10 · 10/10 | 7,633 → 3,438 (**-55.0%**) | 117,510 → 88,309 (-24.9%) | 146.0s → 159.0s (71.8s + 87.1s) |
| **Total (47 tests)** | **47/47 · 47/47 (100%)** | **36,301 → 16,027 (-55.9%)** | **597,622 → 476,280 (-20.3%)** | **795.8s → 779.2s (-2.1%)** |

---

## Auxiliary Benchmark 2: 8-File Multi-Folder Commerce App + Optional `effort="low"` Comparison (Uncapped)

| Configuration | Accuracy | AGY Output Tokens | Total Time (Plan + Exec) |
| :--- | :---: | :---: | :---: |
| **`Antigravity Only` (`high`, uncapped)** | **10/10** | `8,568` (index `100`) | `284.1s` |
| **`Bridge Connected` (`high`)** | **10/10** | `6,552` (**-23.5%**, index `76.5`) | `315.2s` (160.7s + 154.5s) |
| **`Bridge Connected` (`low`)** | **10/10** | **`3,277` (-61.8%, index `38.2`)** | **`217.0s` (-23.6%, speed `131`)** |

---

## Limitations & Honest Interpretation
1. **Sample scope**: Out of the 300 tasks in official `SWE-bench Lite`, we ran all **20** tasks (`Seaborn 3`, `Flask 1`, `SymPy 16`) that passed local Python 3.11 pre-verification (`base_commit` fails and official `gold patch` passes) through real Chrome.
2. **Per-task variance**: On `mwaskom__seaborn-3407`, bridge output tokens increased by `+17.6%`, though cumulative context (`-25.5%`) and wall time (`-24.7%`) still decreased. `sympy__sympy-23191` passed solo only, while `pallets__flask-5063` passed via the bridge only, yielding identical `16/20` overall accuracy.
3. **Recommended operating boundary**: Design, root-cause analysis, refactoring, and multi-file exploration gain the largest wins with the bridge enabled at `high` effort (tokens `-57%` to `-68%`, speed `2.2×`). Conversely, the **6 inefficient scenarios** (1–2 line edits, 3+ round live debugging, sensitive files, etc.) are automatically routed directly to local `agy` under the default configuration.

## How to Reproduce
```bash
npm test                                  # Local MCP server & pack_context self-test
node bench/run-real-chrome-20.mjs         # 20 official SWE-bench Lite tasks via real Chrome gemini.google.com/app
node bench/run-honest-e2e.mjs             # 5 coding tasks (47 tests) end-to-end benchmark
node bench/run-expanded-experiments.mjs   # 8-file multi-folder + low effort comparison
```
