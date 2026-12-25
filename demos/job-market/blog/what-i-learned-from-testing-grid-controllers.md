---
title: "What I learned from testing grid controllers"
date: "2024-09-20"
summary: "Three failure patterns that standard test sets miss, and a cheap way to find them."
---

Most learned controllers I tested looked excellent on their held-out test set
and failed in the first week on a new grid. Here are the three patterns I saw
most often.

## 1. The market is a feature

Models quietly learn the rules of the market they were trained in. When the
rules change, performance drops, and nothing in the original evaluation
predicted it.

## 2. Confidence does not travel

A forecaster that was well calibrated at home becomes overconfident elsewhere.
The fix is not more data from home; it is measuring calibration per site.

## 3. Rare days hide in averages

A 2% drop overall can be a 20% drop on the hottest days of the year. Always
report the worst week next to the average.

The cheap test: before deploying, hold out one entire region, not a random
slice of days. It costs nothing and catches all three.
