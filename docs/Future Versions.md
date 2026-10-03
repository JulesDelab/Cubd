# Car Review App — Future Versions

These features are **not required for V1**.

V1 exists to validate the core idea:

> **Search for a car → log the experience → rate it → RPM represents the overall experience → write a review → look back at it later.**

Future versions should be driven by what users actually want after V1 is being used.

---

# V2 — Social / Community

The accepted release now includes independent follows, accepted Family friendships, Family/Community feeds, whole-journal Public/Family-only visibility and car-first posts. Those rules and acceptance work belong in [V1 Development Gates](V1%20Development%20Gates.md#social). The ideas below extend that scope.

### Profiles

Potential future profile expansion:

- Profile pictures
- Bio
- More detailed driving statistics
- Review history
- Favorite cars
- Cars driven

### Social graph

- Public follower/following lists and counts
- Blocking and relationship moderation
- Push notifications and realtime updates
- Per-drive visibility

### Activity feed

Future activity beyond shared drive posts could include:

> Sam added a GR86 to their favorites

### Interactions

- Likes
- Comments
- Saves/bookmarks

### Lists

Users could create collections such as:

- Cars I want to drive
- Best sounding cars
- Cars I'd buy
- Dream garage
- Cars driven in 2026

### Offline support

Offline drive logging can also be considered in V2 if it was deferred from V1.

Potential flow:

```text
No internet
    ↓
User logs drive
    ↓
Stored locally
    ↓
Connection returns
    ↓
Sync to Supabase
```

---

# V3 — Better Car Database

V1 establishes the basic hierarchy:

```text
Manufacturer
    ↓
Model
    ↓
Generation / Year
    ↓
Trim
```

Future versions could expand this into a much richer vehicle database.

Potential specifications:

- Horsepower
- Torque
- Weight
- 0–100 km/h
- Engine
- Transmission
- Drivetrain
- Fuel type
- MSRP
- Production years

The database could eventually become useful beyond the review system itself.

---

# V4 — Advanced RPM System

The V1 RPM system intentionally uses equal weighting:

```text
Handling      1/6
Power         1/6
Sound         1/6
Comfort       1/6
Looks         1/6
Fuel economy  1/6
```

Future versions could experiment with more sophisticated scoring.

### Vehicle-specific weighting

Different types of cars could emphasize different characteristics.

For example:

**Sports car**

- Handling
- Power
- Sound
- Fun/engagement

**Daily driver**

- Comfort
- Fuel economy
- Practicality
- Reliability

### Personalized weighting

The application could eventually learn what the individual user values.

For example:

> “You tend to rate handling and sound much higher than comfort.”

RPM could then become more representative of the user's personal taste.

This should only be explored after enough real V1 data exists.

---

# V5 — Recommendations

Use the user's driving history to recommend cars.

For example:

```text
Cars you rated highly:

Porsche Cayman    9,100 RPM
Toyota GR86       8,800 RPM
Mazda MX-5        8,700 RPM
```

Then:

> **You might like:** Alpine A110

Recommendations could consider:

- Previous RPM scores
- Individual category ratings
- Cars driven
- Favorite cars
- Cars the user wants to drive
- Car specifications
- Similar users

Recommendations should be based on actual user behavior rather than being a V1 requirement.

---

# V6 — AI Features

AI should only be introduced when it provides a genuinely useful function.

### Review assistance

The user writes a rough review and AI can help organize or polish it while preserving the user's opinion.

### Natural-language search

Instead of searching only by model:

> “What are the most fun cars I've driven?”

or:

> “Show me cars like the GR86 but with more power.”

### AI recommendations

For example:

> “I like lightweight cars, manual transmissions and good handling. What should I drive next?”

AI should complement the existing review system rather than replace it.

---

# V7 — Driving Sessions

V1 deliberately treats a drive as the user's **overall feeling with a car model**.

A future version could optionally record details about an individual driving experience.

Potential data:

- Duration
- Distance
- Route
- Weather
- Road type
- City / highway / track
- Driving conditions

The app could eventually distinguish between:

> **My opinion of this car**

and:

> **This specific time I drove it.**

This would be an expansion of the V1 concept, not a replacement for it.

---

# V8 — Automatic Driving Data

Potential integrations:

- GPS
- Phone sensors
- OBD-II
- Connected cars
- Vehicle APIs

The app could potentially detect a drive and ask:

> “You appear to have driven this car. Log this drive?”

The user would then confirm and complete the review.

This should only be pursued if it makes logging substantially easier without making the app unnecessarily complicated.

---

# V9 — Garage / Ownership

V1 records whether a car was borrowed, rented, owned, etc., as part of the drive information.

A future version could create a dedicated ownership system.

For example:

```text
Driven
├── BMW M3
├── Porsche 911
└── GR86

Owned
├── 2018 GTI
└── 2024 MX-5
```

Potential ownership features:

- Current car
- Previous cars
- Purchase date
- Ownership duration
- Maintenance history
- Modifications
- Ownership photos

Ownership should remain separate from the core driving-review system.

---

# V10 — Events / Clubs / Community

Potential expansion into the broader car community:

- Car meets
- Local events
- Clubs
- Group drives
- Track days
- Community challenges
- User-created events

This would build on the social/community layer introduced in earlier versions.

---

# Long-Term Vision

The application could eventually become:

```text
                    Car Database
                         │
          ┌──────────────┼──────────────┐
          ↓              ↓              ↓
       Reviews         Drives        Ownership
          │              │              │
          └──────────────┼──────────────┘
                         ↓
                    User Profile
                         │
               ┌─────────┴─────────┐
               ↓                   ↓
          Social Community    Recommendations
                                     │
                                     ↓
                                    AI
```

The important distinction is that these are **future possibilities, not promises for V1**.

The V1 product remains intentionally simple:

> **I drove this car → I rated how it felt → RPM represents my overall experience → I wrote what I thought → I can look back at it later.**

Future features should only be added when they strengthen that core experience or when real users demonstrate a clear need for them.
