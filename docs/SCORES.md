# How the scores work

All baselines are personal: they compare a day to your own last 30 days (at least 5 days of data are needed).

## Strain (0–21)

1. Each workout's minutes are split across five heart-rate zones based on its average and max heart rate. Zones are 50–60, 60–70, 70–80, 80–90 and 90–100 % of max heart rate, weighted 1 to 5.
2. Everyday movement adds 6 load points per 1,000 steps.
3. Strain = 21 × (1 − e^(−load / 260)). The curve flattens, so going from 18 to 20 takes far more work than going from 8 to 10.

Max heart rate comes from your age (208 − 0.7 × age) or the highest value seen in your workouts, whichever is higher.

## Sleep (0–100 %)

- **Sleep need** = 7.5 h + 4 min for every strain point above 10 the day before + half of your sleep debt (capped at 90 min).
- **Sleep score** = hours asleep ÷ sleep need, capped at 100 %.
- **Sleep debt** carries over: debt = 0.7 × yesterday's debt + (need − slept), kept between 0 and 10 h.
- **Efficiency** = time asleep ÷ time in bed.
- **Consistency** = 100 − how much your bed and wake times varied over the last 7 nights.

## Recovery (1–99 %)

Recovery = 55 % HRV + 20 % resting heart rate + 25 % sleep score, where:

- **HRV part**: your morning HRV divided by your 30-day average. 70 % of normal scores 0, 130 % scores 100.
- **Resting HR part**: lower than your average is better. 112 % of normal scores 0, 88 % scores 100.

Zones: **green** 67–99 (ready for a hard day), **yellow** 34–66 (moderate), **red** 1–33 (take it easy).

## Suggested strain for the day

| Recovery | Suggested strain |
| --- | --- |
| Green | 14–18 |
| Yellow | 10–14 |
| Red | 5–10 |

These are guides for personal use, not medical advice.
