import type { Prisma } from "@prisma/client";
import { getSettings } from "./settings.js";

/** Adds a stamp when an appointment is completed; converts full cards into rewards. */
export async function awardStamp(tx: Prisma.TransactionClient, appointmentId: string) {
  const s = await getSettings(tx);
  if (!s.loyaltyEnabled) return;
  const a = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId }, include: { customer: true } });
  if (a.loyaltyStampGiven) return;
  const required = Math.max(1, s.loyaltyStampsRequired);
  let stamps = a.customer.loyaltyStamps + 1;
  let rewards = a.customer.loyaltyRewards;
  if (stamps >= required) {
    stamps -= required;
    rewards += 1;
  }
  await tx.customer.update({ where: { id: a.customerId }, data: { loyaltyStamps: stamps, loyaltyRewards: rewards } });
  await tx.appointment.update({ where: { id: a.id }, data: { loyaltyStampGiven: true } });
}

/** Gives back a reward that was reserved for a booking that never happened. */
export async function restoreReward(tx: Prisma.TransactionClient, appointmentId: string) {
  const a = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
  if (!a.loyaltyRewardUsed) return;
  await tx.customer.update({ where: { id: a.customerId }, data: { loyaltyRewards: { increment: 1 } } });
  await tx.appointment.update({ where: { id: a.id }, data: { loyaltyRewardUsed: false } });
}
