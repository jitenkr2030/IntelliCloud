import express from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDatabase } from '../services/database';
import { authMiddleware, AuthenticatedRequest, requirePlan } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import Stripe from 'stripe';

const router = express.Router();
const db = getDatabase();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-06-20',
});

// Get billing account info
router.get('/account', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const billingAccount = await db('billing_accounts')
    .where({ user_id: req.user!.id })
    .first();

  if (!billingAccount) {
    return res.json({ 
      account: null,
      message: 'No billing account found' 
    });
  }

  res.json({ account: billingAccount });
}));

// Get available plans
router.get('/plans', asyncHandler(async (req, res) => {
  const plans = [
    {
      id: 'free',
      name: 'Free',
      description: 'Perfect for getting started',
      price: 0,
      currency: 'USD',
      interval: 'month',
      features: [
        '1 workspace',
        '2 CPU cores',
        '4GB RAM',
        '10GB storage',
        '1000 AI credits/month',
        'Community support'
      ],
      limits: {
        workspaces: 1,
        cpuCores: 2,
        memoryGb: 4,
        storageGb: 10,
        aiCredits: 1000,
        automations: 2,
        teamMembers: 0
      }
    },
    {
      id: 'pro',
      name: 'Pro',
      description: 'For professionals and small teams',
      price: 29,
      currency: 'USD',
      interval: 'month',
      features: [
        '5 workspaces',
        '8 CPU cores',
        '16GB RAM',
        '100GB storage',
        '10000 AI credits/month',
        'Advanced automations',
        'Team collaboration',
        'Priority support',
        'Custom domains',
        'SSL certificates'
      ],
      limits: {
        workspaces: 5,
        cpuCores: 8,
        memoryGb: 16,
        storageGb: 100,
        aiCredits: 10000,
        automations: 25,
        teamMembers: 5
      },
      stripePriceId: 'price_pro_monthly'
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      description: 'For large teams and organizations',
      price: 99,
      currency: 'USD',
      interval: 'month',
      features: [
        'Unlimited workspaces',
        '32 CPU cores',
        '64GB RAM',
        '1TB storage',
        'Unlimited AI credits',
        'Advanced analytics',
        'SSO integration',
        'Dedicated support',
        'Custom integrations',
        'SLA guarantee',
        'Audit logs'
      ],
      limits: {
        workspaces: -1, // unlimited
        cpuCores: 32,
        memoryGb: 64,
        storageGb: 1000,
        aiCredits: -1, // unlimited
        automations: -1, // unlimited
        teamMembers: -1 // unlimited
      },
      stripePriceId: 'price_enterprise_monthly'
    }
  ];

  res.json({ plans });
}));

// Create checkout session for subscription
router.post('/checkout', [
  body('planId').isIn(['pro', 'enterprise']),
  body('successUrl').isURL(),
  body('cancelUrl').isURL()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { planId, successUrl, cancelUrl } = req.body;

  try {
    let billingAccount = await db('billing_accounts')
      .where({ user_id: req.user!.id })
      .first();

    let customerId = billingAccount?.stripe_customer_id;

    // Create Stripe customer if not exists
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: req.user!.email,
        metadata: {
          userId: req.user!.id,
          username: req.user!.username
        }
      });
      customerId = customer.id;

      // Create billing account record
      await db('billing_accounts').insert({
        id: require('uuid').v4(),
        user_id: req.user!.id,
        stripe_customer_id: customerId,
        status: 'active',
        current_plan: { id: 'free', name: 'Free' },
        created_at: new Date(),
        updated_at: new Date()
      });
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [{
        price: planId === 'pro' ? 'price_pro_monthly' : 'price_enterprise_monthly',
        quantity: 1,
      }],
      mode: 'subscription',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId: req.user!.id,
        planId
      }
    });

    res.json({ 
      sessionId: session.id,
      url: session.url
    });
  } catch (error) {
    logger.error('Checkout session creation failed:', error);
    res.status(500).json({ 
      error: 'Failed to create checkout session' 
    });
  }
}));

// Create billing portal session
router.post('/portal', [
  body('returnUrl').isURL()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { returnUrl } = req.body;

  try {
    const billingAccount = await db('billing_accounts')
      .where({ user_id: req.user!.id })
      .first();

    if (!billingAccount?.stripe_customer_id) {
      return res.status(404).json({ 
        error: 'No billing account found' 
      });
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: billingAccount.stripe_customer_id,
      return_url: returnUrl,
    });

    res.json({ 
      url: session.url
    });
  } catch (error) {
    logger.error('Billing portal session creation failed:', error);
    res.status(500).json({ 
      error: 'Failed to create billing portal session' 
    });
  }
}));

// Get usage statistics
router.get('/usage', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const usage = await db('usage_logs')
    .where({ user_id: req.user!.id })
    .andWhere('created_at', '>=', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) // Last 30 days
    .orderBy('created_at', 'desc');

  const usageByResource = usage.reduce((acc, log) => {
    if (!acc[log.resource_type]) {
      acc[log.resource_type] = { count: 0, cost: 0 };
    }
    acc[log.resource_type].count++;
    acc[log.resource_type].cost += parseFloat(log.cost.toString());
    return acc;
  }, {});

  res.json({ 
    usage,
    summary: usageByResource,
    period: '30 days'
  });
}));

// Handle Stripe webhooks
router.post('/webhook', express.raw({ type: 'application/json' }), asyncHandler(async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret!);
  } catch (err) {
    logger.error('Webhook signature verification failed:', err);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdate(subscription);
        break;
      
      case 'customer.subscription.deleted':
        const deletedSubscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(deletedSubscription);
        break;
      
      case 'invoice.payment_succeeded':
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentSucceeded(invoice);
        break;
      
      case 'invoice.payment_failed':
        const failedInvoice = event.data.object as Stripe.Invoice;
        await handlePaymentFailed(failedInvoice);
        break;
      
      default:
        logger.info(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    logger.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
}));

// Update subscription
router.put('/subscription', [
  body('planId').isIn(['pro', 'enterprise'])
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { planId } = req.body;

  try {
    const billingAccount = await db('billing_accounts')
      .where({ user_id: req.user!.id })
      .first();

    if (!billingAccount?.stripe_customer_id) {
      return res.status(404).json({ 
        error: 'No billing account found' 
      });
    }

    // Get current subscription
    const subscriptions = await stripe.subscriptions.list({
      customer: billingAccount.stripe_customer_id,
      status: 'active',
      limit: 1
    });

    if (subscriptions.data.length === 0) {
      return res.status(400).json({ 
        error: 'No active subscription found' 
      });
    }

    const subscription = subscriptions.data[0];

    // Update subscription
    const updatedSubscription = await stripe.subscriptions.update(subscription.id, {
      items: [{
        id: subscription.items.data[0].id,
        price: planId === 'pro' ? 'price_pro_monthly' : 'price_enterprise_monthly'
      }]
    });

    await handleSubscriptionUpdate(updatedSubscription);

    res.json({ 
      message: 'Subscription updated successfully',
      subscription: {
        id: updatedSubscription.id,
        status: updatedSubscription.status,
        plan: planId
      }
    });
  } catch (error) {
    logger.error('Subscription update failed:', error);
    res.status(500).json({ 
      error: 'Failed to update subscription' 
    });
  }
}));

// Cancel subscription
router.post('/cancel', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  try {
    const billingAccount = await db('billing_accounts')
      .where({ user_id: req.user!.id })
      .first();

    if (!billingAccount?.stripe_customer_id) {
      return res.status(404).json({ 
        error: 'No billing account found' 
      });
    }

    const subscriptions = await stripe.subscriptions.list({
      customer: billingAccount.stripe_customer_id,
      status: 'active',
      limit: 1
    });

    if (subscriptions.data.length === 0) {
      return res.status(400).json({ 
        error: 'No active subscription found' 
      });
    }

    const subscription = subscriptions.data[0];

    // Cancel at period end
    await stripe.subscriptions.update(subscription.id, {
      cancel_at_period_end: true
    });

    res.json({ 
      message: 'Subscription will be cancelled at the end of the current billing period',
      cancellationDate: new Date(subscription.current_period_end * 1000)
    });
  } catch (error) {
    logger.error('Subscription cancellation failed:', error);
    res.status(500).json({ 
      error: 'Failed to cancel subscription' 
    });
  }
}));

// Helper functions
async function handleSubscriptionUpdate(subscription: Stripe.Subscription) {
  const userId = subscription.metadata.userId;
  if (!userId) return;

  const planId = subscription.metadata.planId || 'pro';
  
  await db('billing_accounts')
    .where({ user_id: userId })
    .update({
      status: subscription.status,
      current_plan: {
        id: planId,
        name: planId === 'pro' ? 'Pro' : 'Enterprise',
        stripeSubscriptionId: subscription.id
      },
      current_period_start: new Date(subscription.current_period_start * 1000),
      current_period_end: new Date(subscription.current_period_end * 1000),
      updated_at: new Date()
    });

  // Update user's plan type and credits
  const planLimits = getPlanLimits(planId);
  await db('users')
    .where({ id: userId })
    .update({
      plan_type: planId,
      credits_remaining: planLimits.aiCredits,
      updated_at: new Date()
    });

  logger.info(`Subscription updated for user ${userId}: ${planId}`);
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const userId = subscription.metadata.userId;
  if (!userId) return;

  await db('billing_accounts')
    .where({ user_id: userId })
    .update({
      status: 'canceled',
      current_plan: { id: 'free', name: 'Free' },
      updated_at: new Date()
    });

  // Downgrade to free plan
  await db('users')
    .where({ id: userId })
    .update({
      plan_type: 'free',
      credits_remaining: 1000,
      updated_at: new Date()
    });

  logger.info(`Subscription cancelled for user ${userId}`);
}

async function handlePaymentSucceeded(invoice: Stripe.Invoice) {
  logger.info(`Payment succeeded for invoice ${invoice.id}`);
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  logger.warn(`Payment failed for invoice ${invoice.id}`);
}

function getPlanLimits(planId: string) {
  const plans = {
    free: { aiCredits: 1000 },
    pro: { aiCredits: 10000 },
    enterprise: { aiCredits: -1 } // unlimited
  };
  return plans[planId as keyof typeof plans] || plans.free;
}

export default router;