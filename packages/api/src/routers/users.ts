import { eq, or, like } from '@ hira/db';
import { z } from 'zod';
import { protectedProcedure, router } from '../index';
import { db, user, device, preKeyBundle } from '@ hira/db';
import { TRPCError } from '@trpc/server';

export const usersRouter = router({
    /**
     * Get current user profile
     */
    me: protectedProcedure.query(({ ctx }) => {
        return ctx.session.user;
    }),

    /**
     * Search for users by phone number or name
     */
    search: protectedProcedure
        .input(
            z.object({
                query: z.string().min(2),
                limit: z.number().min(1).max(50).default(20),
            })
        )
        .query(async ({ input, ctx }) => {
            const { query, limit } = input;
            const currentUserId = ctx.session.user.id;

            // Search by phone number or name
            const results = await db
                .select({
                    id: user.id,
                    name: user.name,
                    image: user.image,
                    phone: user.phone,
                })
                .from(user)
                .where(
                    or(
                        like(user.name, `%${query}%`),
                        like(user.phone, `%${query}%`)
                    )
                )
                .limit(limit);

            // Exclude current user
            return results.filter((u: { id: string }) => u.id !== currentUserId);
        }),

    /**
     * Get user by ID
     */
    getById: protectedProcedure
        .input(z.object({ userId: z.string() }))
        .query(async ({ input }) => {
            const result = await db
                .select({
                    id: user.id,
                    name: user.name,
                    image: user.image,
                    phone: user.phone,
                    createdAt: user.createdAt,
                })
                .from(user)
                .where(eq(user.id, input.userId))
                .limit(1);

            if (result.length === 0) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: 'User not found',
                });
            }

            return result[0];
        }),

    /**
     * Get user by phone number
     */
    getByPhone: protectedProcedure
        .input(z.object({ phone: z.string() }))
        .query(async ({ input }) => {
            const result = await db
                .select({
                    id: user.id,
                    name: user.name,
                    image: user.image,
                    phone: user.phone,
                })
                .from(user)
                .where(eq(user.phone, input.phone))
                .limit(1);

            return result[0] || null;
        }),

    /**
     * Register a device for push notifications
     */
    registerDevice: protectedProcedure
        .input(
            z.object({
                pushToken: z.string(),
                platform: z.enum(['ios', 'android', 'web']),
                deviceName: z.string().optional(),
                deviceKey: z.string().optional(),
            })
        )
        .mutation(async ({ input, ctx }) => {
            const userId = ctx.session.user.id;

            // Check if device already exists
            const existing = await db
                .select()
                .from(device)
                .where(eq(device.pushToken, input.pushToken))
                .limit(1);

            if (existing.length > 0 && existing[0]) {
                // Update existing device
                await db
                    .update(device)
                    .set({
                        active: true,
                        lastActiveAt: new Date(),
                        deviceName: input.deviceName,
                        deviceKey: input.deviceKey,
                    })
                    .where(eq(device.id, existing[0].id));

                return { id: existing[0].id, updated: true };
            }

            // Create new device
            const id = crypto.randomUUID();
            await db.insert(device).values({
                id,
                userId,
                pushToken: input.pushToken,
                platform: input.platform,
                deviceName: input.deviceName,
                deviceKey: input.deviceKey,
                active: true,
                createdAt: new Date(),
                lastActiveAt: new Date(),
            });

            return { id, updated: false };
        }),

    /**
     * Unregister a device
     */
    unregisterDevice: protectedProcedure
        .input(z.object({ pushToken: z.string() }))
        .mutation(async ({ input }) => {
            await db
                .update(device)
                .set({ active: false })
                .where(eq(device.pushToken, input.pushToken));

            return { success: true };
        }),

    /**
     * Get user's pre-key bundle for E2E encryption
     */
    getPreKeyBundle: protectedProcedure
        .input(z.object({ userId: z.string() }))
        .query(async ({ input }) => {
            const result = await db
                .select({
                    identityKey: preKeyBundle.identityKey,
                    signedPreKey: preKeyBundle.signedPreKey,
                    signedPreKeySignature: preKeyBundle.signedPreKeySignature,
                    oneTimePreKeys: preKeyBundle.oneTimePreKeys,
                })
                .from(preKeyBundle)
                .where(eq(preKeyBundle.userId, input.userId))
                .limit(1);

            if (result.length === 0) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: 'Pre-key bundle not found for user',
                });
            }

            // Parse one-time pre-keys and return one
            const bundle = result[0]!;
            let oneTimePreKey = null;

            if (bundle.oneTimePreKeys) {
                const keys = JSON.parse(bundle.oneTimePreKeys) as Array<{
                    id: number;
                    key: string;
                }>;
                if (keys.length > 0) {
                    oneTimePreKey = keys[0];
                    // Remove the used key from the pool
                    const remainingKeys = keys.slice(1);
                    await db
                        .update(preKeyBundle)
                        .set({ oneTimePreKeys: JSON.stringify(remainingKeys) })
                        .where(eq(preKeyBundle.userId, input.userId));
                }
            }

            return {
                identityKey: bundle.identityKey,
                signedPreKey: bundle.signedPreKey,
                signedPreKeySignature: bundle.signedPreKeySignature,
                oneTimePreKey,
            };
        }),

    /**
     * Upload pre-key bundle for E2E encryption
     */
    uploadPreKeyBundle: protectedProcedure
        .input(
            z.object({
                identityKey: z.string(),
                signedPreKey: z.string(),
                signedPreKeySignature: z.string(),
                oneTimePreKeys: z
                    .array(
                        z.object({
                            id: z.number(),
                            key: z.string(),
                        })
                    )
                    .optional(),
            })
        )
        .mutation(async ({ input, ctx }) => {
            const userId = ctx.session.user.id;

            // Check if bundle exists
            const existing = await db
                .select()
                .from(preKeyBundle)
                .where(eq(preKeyBundle.userId, userId))
                .limit(1);

            if (existing.length > 0) {
                // Update existing bundle
                await db
                    .update(preKeyBundle)
                    .set({
                        identityKey: input.identityKey,
                        signedPreKey: input.signedPreKey,
                        signedPreKeySignature: input.signedPreKeySignature,
                        oneTimePreKeys: input.oneTimePreKeys
                            ? JSON.stringify(input.oneTimePreKeys)
                            : null,
                        updatedAt: new Date(),
                    })
                    .where(eq(preKeyBundle.userId, userId));

                return { updated: true };
            }

            // Create new bundle
            const id = crypto.randomUUID();
            await db.insert(preKeyBundle).values({
                id,
                userId,
                identityKey: input.identityKey,
                signedPreKey: input.signedPreKey,
                signedPreKeySignature: input.signedPreKeySignature,
                oneTimePreKeys: input.oneTimePreKeys
                    ? JSON.stringify(input.oneTimePreKeys)
                    : null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });

            return { updated: false };
        }),
});
