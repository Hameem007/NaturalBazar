/** Built-in starter copy for static pages (Part 8).
 *  The backend seeds the same pages and Admin -> Pages edits win whenever the
 *  API returns a body. This copy only appears when the API is down or a page
 *  body is empty, so a footer link never lands on a blank page.
 *  Demo details (phone, charges, windows) must be replaced before launch —
 *  ideally in Admin -> Pages / Settings, not here. */

export interface FallbackPage { title: string; description: string; html: string }

export const FAQ_ITEMS: { q: string; a: string }[] = [
  { q: "How much is delivery, and how long does it take?",
    a: "The default charge is a flat ৳70 anywhere in Bangladesh, shown at checkout before you confirm. Dhaka orders usually arrive in 1–2 working days and orders outside Dhaka in 2–4. Products marked Free Delivery, and some coupons, waive the charge." },
  { q: "Do I have to pay in advance?",
    a: "No. Cash on delivery is always available and you pay the delivery person when the parcel arrives. If you choose bKash or online payment, you pick how much to pay up front — 50%, 75% or the full amount — and any remainder is due on delivery." },
  { q: "How does bKash payment work?",
    a: "Checkout shows our bKash number and the exact advance amount. Send the money, then type the TrxID from the bKash confirmation SMS into the checkout box. We verify that TrxID before confirming the order, so please double-check it — a wrong TrxID is the most common cause of delay." },
  { q: "Why is each pack size a separate product?",
    a: "Every size has its own price, stock and barcode, so 250g, 500g and 1kg are listed as separate packs. They are linked together: open any one of them and the size chips on the product page jump between sizes." },
  { q: "My honey has gone cloudy or solid. Is it spoiled?",
    a: "Almost certainly not. Real honey crystallises, especially in winter and especially mustard and lychee honey. Stand the sealed jar in warm (not boiling) water for 15–20 minutes and it will clear. Crystallisation is a sign of raw honey, not added sugar." },
  { q: "How do I track my order?",
    a: "Use the Track Order page with the order number from your confirmation page, or sign in and open My Orders. You do not need an account to track — the order number is enough." },
  { q: "A bottle leaked or a pack arrived damaged. What now?",
    a: "Photograph it the day it arrives and send the photo with your order number by WhatsApp or through a support ticket. We will replace the item or refund it, your choice, and you do not need to send a leaking bottle back." },
  { q: "Can I return food if I change my mind?",
    a: "Unopened packs with the seal intact can come back within 7 days. Opened food cannot be resold, so quality complaints are handled case by case — call us and describe the problem; if a batch is at fault, that is on us." },
  { q: "What does PRE ORDER mean?",
    a: "Some food is genuinely seasonal — fresh date gurr in winter, for example. Pre-order items are booked before the batch is made and dispatched on the date given on the product page. You can cancel a pre-order until the batch is packed." },
  { q: "What if an item sells out after I order?",
    a: "Seasonal stock does run out. If that happens we call you before changing anything: wait for the next batch, swap it for something else, or take a refund for that item. We never substitute quietly." },
  { q: "Do you have a shop I can visit?",
    a: "We are online-first, packing from Dhaka and delivering nationwide. If you would rather order by voice, call the hotline and we will place the order for you." },
  { q: "Do you sell wholesale or to restaurants?",
    a: "Yes — shops, restaurants, bakeries and offices buy honey, oil, ghee, spices and rice from us in bulk. Call or message us with the items and quantities and we will quote a trade price." },
];

const p = (title: string, description: string, html: string): FallbackPage => ({ title, description, html });

export const FALLBACK_PAGES: Record<string, FallbackPage> = {
  "about-us": p("About Us", "Who Natural Bazar is: small-batch honey, oils, dates and spices from named Bangladeshi growers.",
    `<p>Natural Bazar began with an ordinary complaint: in the city, the honey, ghee and spices we grew up with were hard to find, and the packs on the shelf rarely said where anything came from.</p>
     <p>So we buy in small batches from growers and makers we can name, and we pack what we would serve at home. Every pack shows its size, its origin and a date. When something is out of season we say so, instead of quietly filling the jar with something else.</p>
     <h3>What you can expect</h3><ul><li>Sealed packs, checked by hand before dispatch</li><li>Honest sizes and prices, with the delivery charge shown before you confirm</li><li>A person on the phone when something goes wrong</li></ul>`),
  "contact-us": p("Contact Us", "Call, WhatsApp or message Natural Bazar about an order or a product.",
    `<p>The quickest way to reach us is by phone or WhatsApp, 9am–9pm, Saturday to Thursday.</p>
     <ul><li>Hotline: +8801700000000</li><li>WhatsApp: +8801700000000</li><li>Email: hello@naturalbazar.demo</li><li>Packing from: Dhaka, Bangladesh</li></ul>
     <p>About an existing order? Keep the order number handy — it is on your confirmation page and in My Orders if you have an account. Or send the form below and we will come back to you.</p>`),
  "company-information": p("Company Information", "Natural Bazar company and licence details.",
    `<p>Natural Bazar is a Bangladeshi online grocery for natural and traditional food: honey, oils and ghee, gurr, dates, spices, nuts and seeds, rice, flours, pickles and tea.</p>
     <ul><li>Registered office: Dhaka, Bangladesh</li><li>Support: hello@naturalbazar.demo · +8801700000000</li><li>Trade licence and BIN: to be added by the owner before launch</li></ul>
     <p>Owner note: put the legal entity name, trade licence number and BIN on this page (Admin → Pages) and in Admin → Settings → Store before taking real orders.</p>`),
  "stories": p("Our Stories", "Seasons and people behind Natural Bazar honey, mustard oil and winter gurr.",
    `<p>Behind every pack there is a place and a season.</p>
     <h3>A few short weeks of lychee</h3><p>When the lychee trees flower, beekeepers move their boxes into the orchards. That flowering is the whole harvest — when the jars sell out, we wait for next year rather than blend.</p>
     <h3>Mustard, pressed slowly</h3><p>Cold pressing takes longer and yields less oil, but the sharp, warm smell survives. That smell, the one that catches the back of your nose, is how you know.</p>
     <h3>Gurr before sunrise</h3><p>Date sap is collected in the dark and boiled the same morning, in winter only. Good gurr is a winter food, and we treat it that way.</p>`),
  "terms-conditions": p("Terms & Conditions", "Ordering, prices, delivery and food-safety terms for Natural Bazar.",
    `<h3>Ordering</h3><p>An order is confirmed once we have reached you by phone or message, or once an advance payment is verified. If we cannot reach you after reasonable tries, we may cancel the order and refund any advance.</p>
     <h3>Prices and stock</h3><p>Prices are in Bangladeshi taka for the pack as described. Seasonal food runs out; if an item sells out after you order, we call before changing anything.</p>
     <h3>Delivery</h3><p>The charge and an estimated time are shown at checkout. Please check seals in front of the delivery person where you can, and tell us the same day about any damage.</p>
     <h3>Natural variation</h3><p>Honey, gurr, oil and spices vary a little in colour and taste between batches and seasons. That is normal and not a defect. Store food as the pack describes and use it within the printed date.</p>`),
  "privacy-policy": p("Privacy Policy", "What Natural Bazar collects, why, and what we never do with it.",
    `<p>We collect only what an order needs: your name, mobile number, delivery address, and an email if you choose to give one. We use it to deliver, to contact you about that order, and to keep your account working.</p>
     <ul><li>We never sell your details.</li><li>The courier receives the name, phone and address for your parcel, nothing more.</li><li>Card details never touch our server — online payment happens on the payment gateway.</li><li>Passwords are stored hashed, and nobody here can read yours.</li><li>Ask us to delete your account and we will, apart from invoices the law makes us keep.</li></ul>
     <p>Your cart and sign-in are kept in your own browser. Analytics, if the owner switches it on, is read in aggregate to see which products people look for.</p>`),
  "careers": p("Careers", "Work with Natural Bazar: packing, delivery, customer care and sourcing.",
    `<p>We are a small team of packers, buyers, drivers and customer-care people who genuinely care about food.</p>
     <p>We hire slowly, mostly in Dhaka: warehouse and packing, delivery, customer care (Bangla and English), and sourcing. Send a short note about yourself and the work you want to hello@naturalbazar.demo. A CV is welcome, but a clear paragraph about what you are good at matters more.</p>`),
  "support-center": p("Support Center", "Track an order, report damage, or talk to Natural Bazar support.",
    `<p>Need a hand? Start with whichever of these fits:</p>
     <ul><li><a href="/track-order">Track an order</a> with just the order number — no account needed.</li><li>Signed in? Open a support ticket from your account, or use the form below.</li><li>Call or WhatsApp +8801700000000, 9am–9pm, Saturday to Thursday.</li></ul>
     <p>Damaged or leaking pack? A photo taken the day it arrives, plus the order number, is all we need to replace or refund it.</p>`),
  "how-to-order": p("How to Order", "Ordering from Natural Bazar in five steps, with or without an account.",
    `<ul><li><strong>1. Pick your packs.</strong> Browse a category or search. Sizes are separate packs, so choose the size you want — the chips on a product page jump between them.</li>
     <li><strong>2. Check the cart.</strong> Quantities, any coupon code, and the delivery charge are all visible before you commit.</li>
     <li><strong>3. Give delivery details.</strong> Name, mobile number, address, district and thana. A reachable mobile number matters most.</li>
     <li><strong>4. Choose payment.</strong> Cash on delivery, bKash, or online. bKash and online ask for a 50%, 75% or full advance.</li>
     <li><strong>5. Keep the order number.</strong> We call to confirm, then pack and dispatch.</li></ul>
     <p>Prefer talking to tapping? Call the hotline and we will place the order for you.</p>`),
  "payment": p("Payment", "Cash on delivery, bKash advance with TrxID, and online card payment at Natural Bazar.",
    `<h3>Cash on delivery</h3><p>Pay the delivery person when the parcel arrives. No advance, no account needed.</p>
     <h3>bKash</h3><p>Send a 50%, 75% or full advance to the number shown at checkout and enter the TrxID from the confirmation SMS. We verify it, confirm the order, and any remainder is due on delivery.</p>
     <h3>Online payment</h3><p>Cards and mobile banking through our payment gateway, with the same advance plans. If the gateway is not switched on yet, checkout says so plainly and saves the order as payment pending — no money is taken and we call you to arrange payment another way.</p>
     <h3>Coupons</h3><p>Enter a code at checkout; the discount is checked again on our server when the order is placed, so the total you see is the total you pay.</p>`),
  "shipping": p("Shipping", "Delivery charges and times across Bangladesh.",
    `<p>We deliver across Bangladesh. The charge is shown at checkout before you confirm — a flat ৳70 by default, unless your district, a free-delivery product or a coupon says otherwise.</p>
     <ul><li>Dhaka: usually 1–2 working days</li><li>Outside Dhaka: usually 2–4 working days</li><li>Pre-order items: dispatched on the date on the product page</li></ul>
     <p>Glass jars and oil bottles travel with extra padding and sealed caps. If anything still leaks, tell us the same day with a photo and we will make it right.</p>`),
  "faq": p("FAQ", "Delivery, bKash advances, crystallised honey, returns and pre-orders — answered.",
    `<p>The questions customers actually ask us. Anything else, call or WhatsApp +8801700000000.</p>`),
  "happy-return": p("Happy Return", "Damaged, wrong or unwanted items: how returns work at Natural Bazar.",
    `<p>If something is wrong we want to know, and we would rather fix it than argue about it.</p>
     <ul><li>Damaged, leaking or wrong item: tell us within 48 hours, with a photo.</li><li>Unopened pack and a change of mind: return within 7 days, seal intact.</li><li>Quality not what you expected: call and describe it. Batch problems are on us.</li></ul>
     <p>Keep the pack and the order number until we have sorted it out together.</p>`),
  "refund-policy": p("Refund Policy", "How and when Natural Bazar refunds bKash, online and cash orders.",
    `<p>Refunds go back the way you paid: a bKash advance to the same bKash number, an online payment through the gateway, and a cash order by bKash or bank transfer.</p>
     <ul><li>We start the refund once the item is back with us — or straight away for a photographed damaged pack.</li><li>Mobile banking usually lands in 3–5 working days; cards can take longer depending on your bank.</li><li>The delivery charge is refunded whenever the mistake was ours.</li></ul>`),
  "exchange": p("Exchange", "Swap an unopened pack for another size or product within 7 days.",
    `<p>Wrong size, or you would rather have the other honey? Unopened packs can be exchanged within 7 days, subject to stock.</p>
     <p>Call us first so we can keep the replacement aside. If the new item costs more or less we settle the difference on delivery. A fresh delivery charge applies, unless we sent the wrong thing in the first place.</p>`),
  "cancellation": p("Cancellation", "Cancelling a Natural Bazar order before dispatch, and pre-order cancellation.",
    `<p>You can cancel free of charge any time until the parcel leaves our warehouse — call or message us with the order number and any advance is refunded in full.</p>
     <p>After dispatch, please talk to us rather than refusing the parcel at the door; refused food usually cannot be resold and is simply wasted. Pre-orders can be cancelled until the batch is packed.</p>`),
  "pre-order": p("Pre-Order", "Seasonal batches booked in advance: how Natural Bazar pre-orders work.",
    `<p>Some of our food exists for a few weeks a year: winter date gurr, lychee-flower honey, a particular mustard harvest. Pre-order lets you book your share before the batch is made.</p>
     <ul><li>The product page gives the expected dispatch window.</li><li>Cash on delivery still works; bKash and online advances are 50%, 75% or full, as usual.</li><li>Weather moves harvests. If a batch slips, we message you with the new date and you may cancel for a full refund.</li></ul>`),
  "extra-discount": p("Extra Discount", "Coupons, combos and free-delivery offers at Natural Bazar.",
    `<p>Three honest ways to pay less here:</p>
     <ul><li><strong>Combos</strong> — bundles priced below the same packs bought separately. The saving is printed on the card, not hidden.</li>
     <li><strong>Coupons</strong> — codes from our page and parcels, entered at checkout and verified on the server.</li>
     <li><strong>Free delivery</strong> — marked products, and some coupons, waive the ৳70 charge entirely.</li></ul>
     <p>We would rather keep the pack price fair all year than inflate it and hold a sale. When there is an offer, the compare-at price is a price we actually charged.</p>`),
};

/** Sidebar order for static pages. */
export const PAGE_NAV: { group: string; slugs: string[] }[] = [
  { group: "Information", slugs: ["about-us", "contact-us", "company-information", "stories", "terms-conditions", "privacy-policy", "careers"] },
  { group: "Support", slugs: ["support-center", "how-to-order", "payment", "shipping", "faq"] },
  { group: "Consumer policy", slugs: ["happy-return", "refund-policy", "exchange", "cancellation", "pre-order", "extra-discount"] },
];
