# Car Review App — V1 Questions

This document retains the original product answers. The accepted Family/Community, whole-journal privacy and car-first post rules now live in [V1 Development Gates](V1%20Development%20Gates.md#social) and supersede the original social deferrals. The frozen V1 production reset must precede any hosted social schema change.

## 1. Core purpose

> An app where I can log cars I’ve driven, rate the driving experience, and keep a personal history of them.

This is the core purpose of V1.

---

## 2. What is a “drive”?

A drive represents the user's **overall feeling with a car model**.

The focus is not necessarily on recording detailed telemetry or a specific driving session. It is about documenting:

> “I drove this car, and this is how I felt about it.”

The same car can therefore potentially be logged again if the user's experience changes or they want to record another experience.

---

## 3. What information is recorded?

V1 records:

- Car
- Date driven
- Rating categories
- Written review (optional)
- Photo (optional)
- Whether it was borrowed, rented, owned, etc.

The exact structure of these fields still needs to be determined during implementation.

---

## 4. The rating system

Instead of asking for one arbitrary overall rating, users rate the car across six categories:

- Handling
- Power
- Sound
- Comfort
- Looks
- Fuel economy

For V1, **every car uses the same categories**, rated with integers from **0–10** in increments of 1.

The user does not directly provide an overall score.

---

## 5. RPM

**RPM is the derived overall experience score.**

The user rates the six categories, and the application calculates the RPM.

### Scale

```text
0 ───────────────────────── 10,000 RPM
```

For V1:

- Maximum: **10,000 RPM**
- Redline: **9,000 RPM**
- Categories are averaged equally
- The user does not manually enter RPM

For example:

```text
Handling      8
Power         9
Sound         10
Comfort       7
Looks         9
Fuel economy  6
```

The average produces the car's RPM score.

The exact visual representation and animation of the tachometer still need to be designed.

---

## 6. Weighting

For V1, all six categories have **equal weighting**.

```text
Handling      1/6
Power         1/6
Sound         1/6
Comfort       1/6
Looks         1/6
Fuel economy  1/6
```

This should remain simple initially.

Different weighting based on vehicle type or user preferences can be considered later once real user data exists.

---

# Remaining Product Questions

## 7. Car identity

A car is a stock model and a year, then notes can be added to differentiate with tuning.

> BMW → M3 → 2024 → Competition

---

## 8. Manufacturers and car database

> Manufacturer → Model → Generation/Year → Trim

To create car entry in V1:

- Admin only
- Users can suggest cars

---

## 9. User profile

A user profile in V1 should contain:

- Cars driven
- Favorite cars: One daily, one fun
- Average RPM
- Recent drives

Public profiles for now, friend based later.

---

## 10. Social features

Keep the following features for V2

- Follow users
- Likes
- Comments
- Activity feed
- Social interactions on public reviews (reviews themselves are public in V1)
- Friends

---

## 11. Photos

Photos are part of the V1 drive information.

Decided: review and photo are optional. Without a photo, show no large image; a small manufacturer logo is conditional on established usage rights, otherwise use a neutral fallback.

- Up to 1 optional photo per review
- Square
- Public

---

## 12. Offline behavior

> Phone has no connection → user logs drive → app stores it locally → syncs later.

Only if not too hard maybe V2.

---

## 13. Authentication

Login methods V1 support

- Email/password

Implementation decisions: login is required before browsing; confirm email at signup; support password recovery, persistent sessions, and logout. Usernames preserve uppercase/lowercase letters and are unique case-insensitively. Use standard Supabase emails for initial testing. See [Gate 6](V1%20Development%20Gates.md#gate-6--authentication) for decisions and [README](../README.md#authentication-setup) for setup.

---

## 14. Privacy

These information are public:

- Review: public
- Rating: public
- Date: public
- Profile: public

---

## 15. Platform

V1 target:

> Android + iOS

using:

> React Native + Expo + TypeScript

---

## 16. Backend

The initial architecture is:

> React Native / Expo  
> ↓  
> Supabase  
> ↓  
> PostgreSQL + Auth + Storage

No custom FastAPI backend initially.

---

## 17. What makes V1 successful?

The current candidate is:

> Search car → log drive → rate experience → calculate RPM → write review → see it on profile.

That is the definition of “V1 works.”
