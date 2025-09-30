import express from "express";
import Stripe from "stripe";
import cors from "cors";
import dotenv from "dotenv";
import nodemailer from "nodemailer";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Email setup (use Gmail, SMTP, or your service)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,  // your email
    pass: process.env.EMAIL_PASS   // your app password (not your real Gmail password)
  }
});

// Checkout session
app.post("/create-checkout-session", async (req, res) => {
  const { packageName, price, date, time } = req.body;

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: packageName },
            unit_amount: parseInt(price.replace(/[^0-9]/g, "")) * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: "https://beamish-unicorn-2d37d9.netlify.app/success",
      cancel_url: "https://beamish-unicorn-2d37d9.netlify.app/cancel",
      metadata: { packageName, price, date, time }, // save booking info in Stripe
    });

    res.json({ id: session.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stripe webhook (called after successful payment)
app.post("/webhook", express.raw({ type: "application/json" }), (req, res) => {
  const sig = req.headers["stripe-signature"];

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;

    const { packageName, price, date, time } = session.metadata;

    // Send confirmation email
    transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: "kumarmanove2003@gmail.com", // dynamic if you collect user email
      subject: "Your Appointment Confirmation",
      text: `✅ Your appointment is confirmed!\n
Package: ${packageName}\n
Price: ${price}\n
Date: ${date}\n
Time: ${time}`,
    });
  }

  res.json({ received: true });
});

app.listen(5000, () =>
  console.log("✅ Server running on http://localhost:5000")
);
