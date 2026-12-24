// How each page is posed before its picture: how many times "+" is pressed, whether the side panel is closed, and the part a
// phone shows instead of the whole, in CSS pixels of the 1200 × 750 view.
export const POSES = {
  "checkout-sequence-uml": { zoom: 3 },
  "checkout-timing-uml": { zoom: 2 },
  "checkout-communication-uml": { zoom: 2 },
  "shop-component-uml": { zoom: 2 },
  "order-composite-uml": { zoom: 1 },
  "giftcards-schedule": { closePanel: true },
};
/** A 4:3 clip `width` wide from `x`, `y`. */
const clip = (x, y, width) => ({ x, y, width, height: width * 0.75 });
export const DETAILS = {
  "shop-erd": clip(530, 270, 420),
  "shop-uml": clip(420, 120, 360),
  "shop-object-uml": clip(540, 140, 400),
  "shop-package-uml": clip(480, 410, 400),
  "shop-component-uml": clip(300, 75, 480),
  "order-composite-uml": clip(340, 105, 480),
  "shop-deployment-uml": clip(420, 215, 480),
  "shop-usecase-uml": clip(440, 200, 440),
  "checkout-sequence-uml": clip(340, 150, 480),
  "checkout-communication-uml": clip(215, 320, 560),
  "checkout-overview-uml": clip(430, 290, 400),
  "checkout-timing-uml": clip(105, 165, 540),
  "fulfilment-activity-uml": clip(400, 150, 400),
  "order-state-uml": clip(400, 125, 440),
  "shop-board": clip(0, 95, 520),
  "shop-roadmap": clip(0, 95, 400),
  "giftcards-schedule": clip(215, 100, 560),
  "shop-risks": clip(5, 148, 480),
  "shop-status": clip(0, 50, 480),
};
