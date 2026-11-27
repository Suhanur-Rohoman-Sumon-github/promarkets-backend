import { Router } from "express";
import mongoose from "mongoose";
import { authGuard } from "../../middleware/authGuard.js";

const router = Router();

const MAX_SPIN_DAYS = 5;
const COOLDOWN_MS = 24 * 60 * 60 * 1000;
const ALWAYS_WIN_AMOUNT = 3;

const spinSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true },
    amount: { type: Number, required: true },
    spunAt: { type: Number, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, trim: true, default: "" },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    firstName: { type: String, trim: true, default: "" },
    lastName: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    state: { type: String, uppercase: true, trim: true, default: "" },
    zip: { type: String, trim: true, default: "" },
    isVerified: { type: Boolean, default: false },
    ssn: { type: String, trim: true, default: "" },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    cash: { type: Number, default: 0, min: 0 },
    portfolio: { type: Number, default: 0, min: 0 },
    hasFirstDeposit: { type: Boolean, default: false },
    spins: { type: [spinSchema], default: [] },
    roles: { type: String, default: "user" },
  },
  { timestamps: true },
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

const US_STATE_NAME_TO_CODE = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  "district of columbia": "DC",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
};

const US_STATE_ZIP_RANGES = {
  AL: [[350, 369]],
  AK: [[995, 999]],
  AZ: [[850, 865]],
  AR: [[716, 729]],
  CA: [[900, 961]],
  CO: [[800, 816]],
  CT: [[60, 69]],
  DE: [[197, 199]],
  DC: [
    [200, 200],
    [202, 205],
  ],
  FL: [[320, 349]],
  GA: [
    [300, 319],
    [398, 399],
  ],
  HI: [[967, 968]],
  ID: [[832, 838]],
  IL: [[600, 629]],
  IN: [[460, 479]],
  IA: [[500, 528]],
  KS: [[660, 679]],
  KY: [[400, 427]],
  LA: [[700, 714]],
  ME: [[39, 49]],
  MD: [[206, 219]],
  MA: [[10, 27]],
  MI: [[480, 499]],
  MN: [[550, 567]],
  MS: [[386, 397]],
  MO: [[630, 658]],
  MT: [[590, 599]],
  NE: [[680, 693]],
  NV: [[889, 898]],
  NH: [[30, 38]],
  NJ: [[70, 89]],
  NM: [[870, 884]],
  NY: [
    [5, 5],
    [100, 149],
  ],
  NC: [[270, 289]],
  ND: [[580, 588]],
  OH: [[430, 459]],
  OK: [[730, 749]],
  OR: [[970, 979]],
  PA: [[150, 196]],
  RI: [[28, 29]],
  SC: [[290, 299]],
  SD: [[570, 577]],
  TN: [[370, 385]],
  TX: [
    [750, 799],
    [885, 885],
  ],
  UT: [[840, 847]],
  VT: [[50, 59]],
  VA: [
    [201, 201],
    [220, 246],
  ],
  WA: [[980, 994]],
  WV: [[247, 268]],
  WI: [[530, 549]],
  WY: [[820, 831]],
};

const SSN_AREA_RANGES = {
  AL: [[416, 424]],
  AK: [[574, 574]],
  AZ: [
    [526, 527],
    [600, 601],
    [764, 765],
  ],
  AR: [
    [429, 432],
    [676, 679],
  ],
  CA: [
    [545, 573],
    [602, 626],
  ],
  CO: [
    [521, 524],
    [650, 653],
  ],
  CT: [[40, 49]],
  DE: [[221, 222]],
  DC: [[577, 579]],
  FL: [
    [261, 267],
    [589, 595],
    [766, 772],
  ],
  GA: [
    [252, 260],
    [667, 675],
  ],
  HI: [
    [575, 576],
    [750, 751],
  ],
  ID: [[518, 519]],
  IL: [[318, 361]],
  IN: [[303, 317]],
  IA: [[478, 485]],
  KS: [[509, 515]],
  KY: [[400, 407]],
  LA: [
    [433, 439],
    [659, 665],
  ],
  ME: [[4, 7]],
  MD: [[212, 220]],
  MA: [[10, 34]],
  MI: [[362, 386]],
  MN: [[468, 477]],
  MS: [
    [425, 428],
    [587, 588],
    [752, 755],
  ],
  MO: [[486, 500]],
  MT: [[516, 517]],
  NE: [[505, 508]],
  NV: [
    [530, 530],
    [680, 680],
  ],
  NH: [[1, 3]],
  NJ: [[135, 158]],
  NM: [
    [525, 525],
    [585, 585],
    [648, 649],
  ],
  NY: [[50, 134]],
  NC: [
    [237, 246],
    [681, 690],
  ],
  ND: [[501, 502]],
  OH: [[268, 302]],
  OK: [[440, 448]],
  OR: [[540, 544]],
  PA: [[159, 211]],
  RI: [[35, 39]],
  SC: [
    [247, 251],
    [654, 658],
  ],
  SD: [[503, 504]],
  TN: [
    [408, 415],
    [756, 763],
  ],
  TX: [
    [449, 467],
    [627, 645],
  ],
  UT: [
    [528, 529],
    [646, 647],
  ],
  VT: [[8, 9]],
  VA: [
    [223, 231],
    [691, 699],
  ],
  WA: [[531, 539]],
  WV: [[232, 236]],
  WI: [[387, 399]],
  WY: [[520, 520]],
};

function isSsnValid(ssn, stateCode) {
  const digits = String(ssn || "").replace(/\D/g, "");
  if (digits.length !== 9) return false;
  if (/^(\d)\1{8}$/.test(digits)) return false;
  if ("0123456789".includes(digits) || "9876543210".includes(digits))
    return false;

  const area = Number(digits.slice(0, 3));
  const group = digits.slice(3, 5);
  const serial = digits.slice(5);

  if (area === 0 || area === 666 || area >= 900) return false;
  if (group === "00" || serial === "0000") return false;

  const ranges = SSN_AREA_RANGES[String(stateCode || "").toUpperCase()];
  if (!ranges) return false;

  return ranges.some(([min, max]) => area >= min && area <= max);
}

function toStateCode(rawState, isoLvl4) {
  if (isoLvl4 && typeof isoLvl4 === "string" && isoLvl4.startsWith("US-")) {
    return isoLvl4.slice(3).toUpperCase();
  }
  const s = String(rawState || "").trim();
  if (s.length === 2 && US_STATE_ZIP_RANGES[s.toUpperCase()]) {
    return s.toUpperCase();
  }
  return US_STATE_NAME_TO_CODE[s.toLowerCase()] || "";
}

function isZipValidForState(zip, stateCode) {
  const cleanZip = String(zip || "").trim();
  if (!/^\d{5}$/.test(cleanZip)) return false;

  const ranges =
    US_STATE_ZIP_RANGES[
      String(stateCode || "")
        .trim()
        .toUpperCase()
    ];
  if (!ranges) return false;

  const prefix = Number(cleanZip.slice(0, 3));
  return ranges.some(([min, max]) => prefix >= min && prefix <= max);
}

function toSafeUser(user) {
  const hasDeposited = Boolean(
    user.hasFirstDeposit ||
    Number(user.cash) > 0 ||
    (Array.isArray(user.spins) && user.spins.length > 0),
  );

  return {
    id: user._id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    address: user.address,
    city: user.city,
    state: user.state,
    zip: user.zip,
    isVerified: user.isVerified,
    verificationStatus: user.verificationStatus,
    cash: user.cash,
    portfolio: user.portfolio,
    hasFirstDeposit: hasDeposited,
    spins: Array.isArray(user.spins) ? user.spins : [],
    roles: user.roles || "user",
  };
}

// GET /api/v1/users/address-search?q=...
router.get("/address-search", async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 3) {
      return res.status(200).json({ success: true, data: [] });
    }

    const suggestions = [];

    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        q,
      )}&limit=10&lang=en&bbox=-179.15,18.91,-66.93,71.39`;

      const phRes = await fetch(photonUrl);
      if (phRes.ok) {
        const phJson = await phRes.json();
        const features = Array.isArray(phJson?.features) ? phJson.features : [];

        for (let idx = 0; idx < features.length; idx++) {
          const p = features[idx]?.properties || {};
          if (p.countrycode !== "US") continue;

          const streetLine = [p.housenumber, p.street]
            .filter(Boolean)
            .join(" ")
            .trim();
          const city = p.city || p.town || p.village || p.county || "";
          const stateCode = toStateCode(p.state, "");
          let zip = String(p.postcode || "")
            .replace(/\D/g, "")
            .slice(0, 5);

          if (!zip && stateCode && city) {
            try {
              const zRes = await fetch(
                `https://api.zippopotam.us/us/${stateCode}/${encodeURIComponent(
                  city,
                )}`,
              );
              if (zRes.ok) {
                const zJson = await zRes.json();
                zip = String(zJson?.places?.[0]?.["post code"] || "").slice(
                  0,
                  5,
                );
              }
            } catch {
              // ignore zip lookup error
            }
          }

          const mainText = streetLine || p.name || city;
          const addressValue = streetLine || p.name || mainText;
          const secondaryText = [city, stateCode, zip]
            .filter(Boolean)
            .join(", ");

          if (mainText) {
            suggestions.push({
              id: `ph-${p.osm_id || idx}`,
              mainText,
              secondaryText,
              address: addressValue,
              city,
              stateCode,
              zip,
            });
          }
          if (suggestions.length >= 6) break;
        }
      }
    } catch {
      // fall back to Nominatim
    }

    if (suggestions.length === 0) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          q,
        )}&countrycodes=us&format=json&addressdetails=1&limit=6`;

        const nomRes = await fetch(nomUrl, {
          headers: {
            "User-Agent": "PromarketsApp/1.0",
            "Accept-Language": "en-US,en;q=0.9",
          },
        });

        if (nomRes.ok) {
          const nomData = await nomRes.json();
          if (Array.isArray(nomData)) {
            nomData.forEach((item) => {
              const addr = item.address || {};
              const streetLine = [addr.house_number, addr.road]
                .filter(Boolean)
                .join(" ")
                .trim();
              const city =
                addr.city ||
                addr.town ||
                addr.village ||
                addr.hamlet ||
                addr.county ||
                "";
              const stateCode = toStateCode(addr.state, addr["ISO3166-2-lvl4"]);
              const zip = String(addr.postcode || "")
                .replace(/\D/g, "")
                .slice(0, 5);

              const mainText =
                streetLine ||
                item.name ||
                String(item.display_name || "").split(",")[0];
              const addressValue = streetLine || mainText;
              const secondaryText = [city, stateCode, zip]
                .filter(Boolean)
                .join(", ");

              if (mainText) {
                suggestions.push({
                  id: `nom-${item.place_id}`,
                  mainText,
                  secondaryText,
                  address: addressValue,
                  city,
                  stateCode,
                  zip,
                });
              }
            });
          }
        }
      } catch {
        // ignore backup error
      }
    }

    return res.status(200).json({ success: true, data: suggestions });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/users/google-auth
router.post("/google-auth", async (req, res, next) => {
  try {
    const { email, username } = req.body || {};
    const normalizedEmail = String(email || "")
      .toLowerCase()
      .trim();

    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "Google email is required.",
      });
    }

    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      const derivedUsername =
        String(username || "").trim() || normalizedEmail.split("@")[0];
      user = await User.create({
        username: derivedUsername,
        email: normalizedEmail,
        isVerified: false,
        verificationStatus: "pending",
      });
    }

    return res.status(200).json({
      success: true,
      data: toSafeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/users/verify
router.post("/verify", async (req, res, next) => {
  try {
    const { email, firstName, lastName, address, city, state, zip, ssn } =
      req.body || {};

    if (!email) {
      return res.status(400).json({
        success: false,
        loggedOut: true,
        message: "Email is required.",
      });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        success: false,
        loggedOut: true,
        message: "User not found. Logged out.",
      });
    }

    const normalizedState = String(state || "")
      .trim()
      .toUpperCase();
    const cleanZip = String(zip || "").trim();

    const zipOk = isZipValidForState(cleanZip, normalizedState);
    const ssnOk = isSsnValid(ssn, normalizedState);

    const validProfile =
      Boolean(firstName?.trim()) &&
      Boolean(lastName?.trim()) &&
      Boolean(address?.trim()) &&
      zipOk &&
      ssnOk;

    if (!validProfile) {
      user.isVerified = false;
      user.verificationStatus = "rejected";
      await user.save();
      res.clearCookie?.("token");

      const reason = !ssnOk
        ? "We are unable to verify your Identity. "
        : !zipOk
          ? `ZIP code (${cleanZip || "empty"}) does not match state ${normalizedState}.`
          : "Missing required profile information.";

      return res.status(403).json({
        success: false,
        loggedOut: true,
        message: `${reason} Please check your information and try again.`,
      });
    }

    user.firstName = firstName.trim();
    user.lastName = lastName.trim();
    user.username = `${user.firstName} ${user.lastName}`.trim();
    user.address = address.trim();
    user.city = String(city || "").trim();
    user.state = normalizedState;
    user.zip = cleanZip;
    user.isVerified = true;
    user.verificationStatus = "verified";
    user.ssn = String(ssn || "").trim();
    await user.save();

    return res.status(200).json({
      success: true,
      loggedOut: false,
      message: "Account verified and saved.",
      data: toSafeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/users/cash
router.patch("/cash", authGuard, async (req, res, next) => {
  try {
    const { email, cash, portfolio, hasFirstDeposit } = req.body || {};
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required.",
      });
    }

    const updateFields = {};
    if (cash !== undefined && Number.isFinite(Number(cash))) {
      updateFields.cash = Math.max(0, Number(cash));
      if (Number(cash) > 0) {
        updateFields.hasFirstDeposit = true;
      }
    }
    if (portfolio !== undefined && Number.isFinite(Number(portfolio))) {
      updateFields.portfolio = Math.max(0, Number(portfolio));
    }
    if (hasFirstDeposit === true) {
      updateFields.hasFirstDeposit = true;
    }

    const user = await User.findOneAndUpdate(
      { email: String(email).toLowerCase().trim() },
      { $set: updateFields },
      { new: true },
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: toSafeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/users/spin
// POST /api/v1/users/spin
router.post("/spin", authGuard, async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required.",
      });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.hasFirstDeposit && Number(user.cash || 0) <= 0) {
      return res.status(403).json({
        success: false,
        message: "First deposit is required before spinning.",
      });
    }

    const spins = Array.isArray(user.spins) ? user.spins : [];
    if (spins.length >= MAX_SPIN_DAYS) {
      return res.status(400).json({
        success: false,
        message: "All 5 daily spins have already been claimed.",
      });
    }

    const lastSpin = spins[spins.length - 1];
    const now = Date.now();
    if (lastSpin && now - Number(lastSpin.spunAt) < COOLDOWN_MS) {
      return res.status(429).json({
        success: false,
        message: "24-hour cooldown is still active.",
        nextSpinAt: Number(lastSpin.spunAt) + COOLDOWN_MS,
      });
    }

    const newSpin = {
      day: spins.length + 1,
      amount: ALWAYS_WIN_AMOUNT,
      spunAt: now,
    };

    const nextCash = Number(user.cash || 0) + ALWAYS_WIN_AMOUNT;

    const updateOp = Array.isArray(user.spins)
      ? {
          $set: { hasFirstDeposit: true, cash: nextCash },
          $push: { spins: newSpin },
        }
      : {
          $set: { hasFirstDeposit: true, cash: nextCash, spins: [newSpin] },
        };

    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id },
      updateOp,
      { new: true, strict: false },
    ).lean();

    return res.status(200).json({
      success: true,
      spin: newSpin,
      data: toSafeUser(updatedUser),
    });
  } catch (err) {
    console.error("POST /api/v1/users/spin error:", err);
    return res.status(500).json({
      success: false,
      message: err?.message || "Internal server error",
    });
  }
});

// GET /api/v1/users/:email
router.get("/:email", authGuard, async (req, res, next) => {
  try {
    const user = await User.findOne({
      email: String(req.params.email).toLowerCase().trim(),
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: toSafeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
