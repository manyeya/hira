import { relations } from 'drizzle-orm';
import { pgTable, text, timestamp, boolean, index } from 'drizzle-orm/pg-core';
import { user } from './auth';

/**
 * Device table for push notifications and multi-device support
 */
export const device = pgTable(
    'device',
    {
        id: text('id').primaryKey(),
        userId: text('user_id')
            .notNull()
            .references(() => user.id, { onDelete: 'cascade' }),
        pushToken: text('push_token').notNull(),
        platform: text('platform').notNull(), // 'ios' | 'android' | 'web'
        deviceName: text('device_name'),
        deviceKey: text('device_key'), // Device-specific encryption key
        active: boolean('active').default(true).notNull(),
        createdAt: timestamp('created_at').defaultNow().notNull(),
        lastActiveAt: timestamp('last_active_at'),
    },
    (table) => [
        index('device_userId_idx').on(table.userId),
        index('device_pushToken_idx').on(table.pushToken),
    ]
);

/**
 * Pre-key bundle table for E2E encryption
 */
export const preKeyBundle = pgTable(
    'prekey_bundle',
    {
        id: text('id').primaryKey(),
        userId: text('user_id')
            .notNull()
            .references(() => user.id, { onDelete: 'cascade' }),
        identityKey: text('identity_key').notNull(),
        signedPreKey: text('signed_prekey').notNull(),
        signedPreKeySignature: text('signed_prekey_signature').notNull(),
        oneTimePreKeys: text('one_time_prekeys'), // JSON array of {id, key}
        createdAt: timestamp('created_at').defaultNow().notNull(),
        updatedAt: timestamp('updated_at')
            .defaultNow()
            .$onUpdate(() => new Date())
            .notNull(),
    },
    (table) => [index('prekey_userId_idx').on(table.userId)]
);

/**
 * Device relations
 */
export const deviceRelations = relations(device, ({ one }) => ({
    user: one(user, {
        fields: [device.userId],
        references: [user.id],
    }),
}));

/**
 * Pre-key bundle relations
 */
export const preKeyBundleRelations = relations(preKeyBundle, ({ one }) => ({
    user: one(user, {
        fields: [preKeyBundle.userId],
        references: [user.id],
    }),
}));
