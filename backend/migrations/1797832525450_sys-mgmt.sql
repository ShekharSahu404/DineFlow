
-- ============================================
-- Up Migration
-- System Management and Background Processing
-- ============================================

-- 61. Notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID
        REFERENCES restaurants(id) ON DELETE CASCADE,

    user_id UUID
        REFERENCES users(id) ON DELETE SET NULL,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    notification_type VARCHAR(50) NOT NULL,

    channel VARCHAR(20) NOT NULL,

    title VARCHAR(200),
    message TEXT NOT NULL,

    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,

    status VARCHAR(20) NOT NULL DEFAULT 'pending',

    sent_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_notification_channel
        CHECK (
            channel IN ('email', 'sms', 'push', 'in_app')
        ),

    CONSTRAINT chk_notification_status
        CHECK (
            status IN (
                'pending',
                'processing',
                'sent',
                'delivered',
                'failed',
                'read'
            )
        ),

    CONSTRAINT chk_notification_recipient
        CHECK (user_id IS NOT NULL OR customer_id IS NOT NULL)
);


-- 62. Notification Templates
CREATE TABLE notification_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID
        REFERENCES restaurants(id) ON DELETE CASCADE,

    template_key VARCHAR(100) NOT NULL,

    channel VARCHAR(20) NOT NULL,

    subject VARCHAR(200),
    body TEXT NOT NULL,

    variables JSONB NOT NULL DEFAULT '{}'::JSONB,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_notification_template_channel
        CHECK (
            channel IN ('email', 'sms', 'push', 'in_app')
        )
);


-- Global templates: restaurant_id IS NULL
CREATE UNIQUE INDEX uq_global_notification_template
    ON notification_templates(template_key, channel)
    WHERE restaurant_id IS NULL;

-- Restaurant-specific templates
CREATE UNIQUE INDEX uq_restaurant_notification_template
    ON notification_templates(restaurant_id, template_key, channel)
    WHERE restaurant_id IS NOT NULL;


-- 63. Audit Logs
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID
        REFERENCES restaurants(id) ON DELETE SET NULL,

    branch_id UUID
        REFERENCES branches(id) ON DELETE SET NULL,

    user_id UUID
        REFERENCES users(id) ON DELETE SET NULL,

    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,

    old_values JSONB,
    new_values JSONB,

    ip_address INET,
    user_agent TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 64. Payment Webhook Events
CREATE TABLE payment_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    provider VARCHAR(50) NOT NULL,
    provider_event_id VARCHAR(150) NOT NULL,

    event_type VARCHAR(100) NOT NULL,

    payload JSONB NOT NULL,

    processing_status VARCHAR(20) NOT NULL DEFAULT 'pending',

    attempts INTEGER NOT NULL DEFAULT 0,

    processed_at TIMESTAMPTZ,
    error_message TEXT,

    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_payment_webhook_provider_event
        UNIQUE (provider, provider_event_id),

    CONSTRAINT chk_webhook_processing_status
        CHECK (
            processing_status IN (
                'pending',
                'processing',
                'processed',
                'failed'
            )
        ),

    CONSTRAINT chk_webhook_attempts
        CHECK (attempts >= 0)
);


-- 65. Outbox Events
CREATE TABLE outbox_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID
        REFERENCES restaurants(id) ON DELETE SET NULL,

    aggregate_type VARCHAR(100) NOT NULL,
    aggregate_id UUID NOT NULL,

    event_type VARCHAR(100) NOT NULL,

    payload JSONB NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'pending',

    retry_count INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    published_at TIMESTAMPTZ,

    CONSTRAINT chk_outbox_status
        CHECK (
            status IN (
                'pending',
                'processing',
                'published',
                'failed'
            )
        ),

    CONSTRAINT chk_outbox_retry_count
        CHECK (retry_count >= 0),

    CONSTRAINT chk_outbox_published_at
        CHECK (
            (status = 'published' AND published_at IS NOT NULL)
            OR
            (status <> 'published' AND published_at IS NULL)
        )
);


-- ============================================
-- Indexes
-- ============================================

-- Notifications
CREATE INDEX idx_notifications_user
    ON notifications(user_id, created_at DESC)
    WHERE user_id IS NOT NULL;

CREATE INDEX idx_notifications_customer
    ON notifications(customer_id, created_at DESC)
    WHERE customer_id IS NOT NULL;

CREATE INDEX idx_notifications_pending
    ON notifications(status, created_at)
    WHERE status IN ('pending', 'processing');

CREATE INDEX idx_notifications_restaurant
    ON notifications(restaurant_id, created_at DESC)
    WHERE restaurant_id IS NOT NULL;


-- Notification Templates
CREATE INDEX idx_notification_templates_restaurant
    ON notification_templates(restaurant_id);


-- Audit Logs
CREATE INDEX idx_audit_logs_restaurant_created
    ON audit_logs(restaurant_id, created_at DESC);

CREATE INDEX idx_audit_logs_branch_created
    ON audit_logs(branch_id, created_at DESC);

CREATE INDEX idx_audit_logs_user_created
    ON audit_logs(user_id, created_at DESC);

CREATE INDEX idx_audit_logs_entity
    ON audit_logs(entity_type, entity_id);

CREATE INDEX idx_audit_logs_action
    ON audit_logs(action, created_at DESC);


-- Payment Webhook Events
CREATE INDEX idx_payment_webhook_pending
    ON payment_webhook_events(received_at)
    WHERE processing_status IN ('pending', 'failed');

CREATE INDEX idx_payment_webhook_status
    ON payment_webhook_events(processing_status, received_at);


-- Outbox Events
CREATE INDEX idx_outbox_pending
    ON outbox_events(created_at)
    WHERE status = 'pending';

CREATE INDEX idx_outbox_aggregate
    ON outbox_events(aggregate_type, aggregate_id);

CREATE INDEX idx_outbox_restaurant
    ON outbox_events(restaurant_id, created_at DESC);


-- ============================================
-- Down Migration
-- ============================================

DROP TABLE IF EXISTS outbox_events;
DROP TABLE IF EXISTS payment_webhook_events;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS notification_templates;
DROP TABLE IF EXISTS notifications;
