const Category = require('../models/Category');
const Auction = require('../models/Auction');

function getAiProviderConfig() {
  if (process.env.GEMINI_API_KEY) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.AI_MODEL || 'gemini-2.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      apiKey: process.env.OPENAI_API_KEY,
    };
  }
  return {
    configured: false,
    provider: 'fallback',
    model: 'local-heuristic',
    apiKey: null,
  };
}

function extractJsonObject(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (_err) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch (_err2) {
      return null;
    }
  }
}

async function callLLM({ systemPrompt, userPrompt, expectJson = false, temperature = 0.4 }) {
  const cfg = getAiProviderConfig();
  if (!cfg.configured) {
    return { ok: false, provider: 'fallback', text: null };
  }

  if (cfg.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cfg.model
    )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return { ok: true, provider: 'gemini', model: cfg.model, text };
  }

  if (cfg.provider === 'openai') {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature,
        ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content || '';
    return { ok: true, provider: 'openai', model: cfg.model, text };
  }

  return { ok: false, provider: 'fallback', text: null };
}

async function generateAuctionListing({ title, notes = '', condition = 'Good', categoryName = '' }) {
  const categories = await Category.find({ isActive: true }).select('name slug');
  const categoryList = categories.map((c) => `${c.name} (slug: ${c.slug})`).join(', ');

  const systemPrompt = `You are an expert e-commerce and online auction copywriter in India (currency INR ₹).
Return a valid JSON object with exact keys:
- "title": refined clear auction title (max 110 chars)
- "description": persuasive, honest 3-5 sentence product description highlighting condition, specs, and buyer value
- "suggestedCategorySlug": best matching slug from [${categories.map((c) => c.slug).join(', ')}]
- "suggestedStartingPrice": integer INR starting bid (e.g. 5000)
- "suggestedMinimumIncrement": integer INR increment (e.g. 250 or 500)
- "shippingInformation": concise shipping & packaging suggestion
- "tips": array of 2 short seller tips`;

  const userPrompt = `Draft an auction listing for:
Title/Item: ${title}
Condition: ${condition}
Selected Category: ${categoryName || 'Auto-detect'}
Additional Notes: ${notes || 'None provided'}
Available Categories: ${categoryList}`;

  try {
    const result = await callLLM({ systemPrompt, userPrompt, expectJson: true, temperature: 0.5 });
    if (result.ok) {
      const parsed = extractJsonObject(result.text);
      if (parsed && parsed.description) {
        return {
          aiPowered: true,
          provider: result.provider,
          model: result.model,
          listing: parsed,
        };
      }
    }
  } catch (err) {
    console.error('[AI:generateAuctionListing] Fallback triggered:', err.message);
  }

  // Safe local heuristic fallback when API key is not configured
  const lower = `${title} ${notes}`.toLowerCase();
  let matchedSlug = 'other';
  if (/iphone|phone|samsung|pixel|oneplus|mobile/.test(lower)) matchedSlug = 'mobiles';
  else if (/laptop|macbook|thinkpad|inspiron|notebook/.test(lower)) matchedSlug = 'laptops';
  else if (/watch|jacket|shoe|sneaker|bag|fashion/.test(lower)) matchedSlug = 'fashion';
  else if (/car|bike|scooter|motorcycle|helmet/.test(lower)) matchedSlug = 'vehicles';
  else if (/chair|desk|table|sofa|furniture/.test(lower)) matchedSlug = 'furniture';
  else if (/camera|sony|headphone|speaker|console|tv/.test(lower)) matchedSlug = 'electronics';
  else if (/cycle|cricket|dumbbell|treadmill|sport/.test(lower)) matchedSlug = 'sports';

  const basePrice = condition === 'New' ? 12000 : condition === 'Like New' ? 9000 : 5000;
  return {
    aiPowered: false,
    provider: 'fallback',
    model: 'local-heuristic',
    listing: {
      title: String(title).trim(),
      description: `${String(title).trim()} in ${condition} condition. ${
        notes ? `${String(notes).trim()} ` : ''
      }Carefully inspected and ready for competitive live bidding. Includes full buyer transparency and fast dispatch upon auction completion.`,
      suggestedCategorySlug: matchedSlug,
      suggestedStartingPrice: basePrice,
      suggestedMinimumIncrement: Math.max(100, Math.round(basePrice * 0.05)),
      shippingInformation: 'Insured pan-India courier dispatch within 2 business days or local pickup.',
      tips: [
        'Upload 3–5 clear photos from multiple angles to attract higher bids.',
        'Set a realistic starting price to build early bidding momentum.',
      ],
    },
  };
}

async function getAuctionInsights(auctionId) {
  const auction = await Auction.findById(auctionId)
    .populate('category', 'name slug')
    .populate('seller', 'name ratingAvg ratingCount');

  if (!auction) return null;

  const activePrice = auction.bidCount > 0 ? auction.currentBid : auction.startingPrice;
  const nextMin =
    auction.bidCount > 0 ? auction.currentBid + auction.minimumIncrement : auction.startingPrice;
  const hoursLeft = Math.max(
    0,
    Math.round(((new Date(auction.endDate).getTime() - Date.now()) / 3600000) * 10) / 10
  );

  const systemPrompt = `You are an expert auction bidding advisor. Analyze the listing and return JSON with exact keys:
- "summary": 2-sentence buyer summary of the item & current auction momentum
- "dealRating": one of "High Value Opportunity", "Competitive Market", or "Hot Auction"
- "highlights": array of 3 concise bullet points (condition, shipping, seller/reserve context)
- "biddingTip": 1 actionable strategy tip referencing the next minimum bid ₹${nextMin}`;

  const userPrompt = `Auction: "${auction.title}"
Category: ${auction.category?.name || 'General'}
Condition: ${auction.productCondition || 'Good'}
Description: ${auction.description}
Starting Price: ₹${auction.startingPrice}
Current Highest Bid: ₹${activePrice}
Total Bids: ${auction.bidCount}
Minimum Increment: ₹${auction.minimumIncrement}
Hours Remaining: ${hoursLeft}
Status: ${auction.status}
Seller Rating: ${auction.seller?.ratingAvg || 0} (${auction.seller?.ratingCount || 0} reviews)
Shipping: ${auction.shippingInformation || 'Standard shipping'}`;

  try {
    const result = await callLLM({ systemPrompt, userPrompt, expectJson: true, temperature: 0.3 });
    if (result.ok) {
      const parsed = extractJsonObject(result.text);
      if (parsed && parsed.summary) {
        return {
          aiPowered: true,
          provider: result.provider,
          model: result.model,
          insights: parsed,
        };
      }
    }
  } catch (err) {
    console.error('[AI:getAuctionInsights] Fallback triggered:', err.message);
  }

  const dealRating =
    auction.bidCount === 0
      ? 'High Value Opportunity'
      : auction.bidCount >= 5
      ? 'Hot Auction'
      : 'Competitive Market';

  return {
    aiPowered: false,
    provider: 'fallback',
    model: 'local-heuristic',
    insights: {
      summary: `"${auction.title}" is listed in ${auction.productCondition || 'Good'} condition with ${
        auction.bidCount
      } bid(s) so far and ${hoursLeft}h remaining.`,
      dealRating,
      highlights: [
        `Condition listed as ${auction.productCondition || 'Good'} in ${auction.location}.`,
        auction.bidCount === 0
          ? `No bids placed yet — you can open at ₹${auction.startingPrice.toLocaleString('en-IN')}.`
          : `Current highest bid is ₹${activePrice.toLocaleString('en-IN')} across ${auction.bidCount} bids.`,
        auction.shippingInformation || 'Standard insured shipping or local pickup available.',
      ],
      biddingTip:
        auction.status === 'active'
          ? `Next valid bid starts at ₹${nextMin.toLocaleString('en-IN')}. Watch the countdown and set your max budget before bidding.`
          : `This auction is currently "${auction.status}". Add it to your watchlist to stay updated.`,
    },
  };
}

async function chatWithMarketplaceAssistant({ message, history = [] }) {
  const liveAuctions = await Auction.find({ status: { $in: ['active', 'upcoming'] } })
    .populate('category', 'name slug')
    .sort({ bidCount: -1, createdAt: -1 })
    .limit(12)
    .select('title category startingPrice currentBid bidCount status endDate productCondition location');

  const catalogContext = liveAuctions
    .map((a) => {
      const price = a.bidCount > 0 ? a.currentBid : a.startingPrice;
      return `- [${a._id}] "${a.title}" | ${a.category?.name || 'General'} | Condition: ${
        a.productCondition || 'Good'
      } | Price: ₹${price} | Bids: ${a.bidCount} | Status: ${a.status} | Location: ${a.location}`;
    })
    .join('\n');

  const systemPrompt = `You are AuctionHub AI, a helpful shopping & selling concierge for the AuctionHub E-Auction Management System.
Help users discover live auctions, explain bidding rules (single account for buying/selling, no self-bidding, atomic bidding, reserve price, automatic closing), and recommend matching items ONLY from the live catalog below.
When referencing an auction from the catalog, include its exact title and price in ₹.
Keep replies concise (under 140 words) and friendly.

Live Marketplace Catalog:
${catalogContext || 'No active auctions currently.'}`;

  const historyText = Array.isArray(history)
    ? history
        .slice(-4)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n')
    : '';

  const userPrompt = historyText ? `${historyText}\nUser: ${message}` : message;

  try {
    const result = await callLLM({ systemPrompt, userPrompt, expectJson: false, temperature: 0.4 });
    if (result.ok && result.text) {
      return {
        aiPowered: true,
        provider: result.provider,
        model: result.model,
        reply: result.text.trim(),
        matchedAuctions: findMatchingAuctions(message, liveAuctions),
      };
    }
  } catch (err) {
    console.error('[AI:chat] Fallback triggered:', err.message);
  }

  const matched = findMatchingAuctions(message, liveAuctions);
  let reply = '';
  const q = message.toLowerCase();
  if (/reserve/.test(q)) {
    reply =
      'A reserve price is the hidden minimum price a seller sets. If the highest bid at closing is below the reserve, the item ends as unsold.';
  } else if (/sell|create|list/.test(q)) {
    reply =
      'You can create an auction directly from your single AuctionHub account! Click "Create Auction" in the navbar, add photos and pricing, and use our AI Listing Assistant to auto-write descriptions.';
  } else if (matched.length > 0) {
    reply = `Here are ${matched.length} matching live listing(s) from AuctionHub right now. Click any card below to inspect or place a real-time bid:`;
  } else {
    reply = `We currently have ${liveAuctions.length} active/upcoming auctions across Electronics, Mobiles, Laptops, Fashion, Furniture, and Sports. Try asking about a specific category, budget, or check Explore Auctions!`;
  }

  return {
    aiPowered: false,
    provider: 'fallback',
    model: 'local-heuristic',
    reply,
    matchedAuctions: matched,
  };
}

function findMatchingAuctions(query, auctions) {
  const tokens = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !['the', 'and', 'for', 'with', 'under', 'find', 'show', 'any', 'what', 'how'].includes(t));

  if (tokens.length === 0) return auctions.slice(0, 3);

  const scored = auctions
    .map((a) => {
      const hay = `${a.title} ${a.category?.name || ''} ${a.location} ${a.productCondition || ''}`.toLowerCase();
      const score = tokens.reduce((acc, tok) => (hay.includes(tok) ? acc + 1 : acc), 0);
      return { auction: a, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return (scored.length > 0 ? scored.map((x) => x.auction) : auctions).slice(0, 3);
}

module.exports = {
  getAiProviderConfig,
  generateAuctionListing,
  getAuctionInsights,
  chatWithMarketplaceAssistant,
};
