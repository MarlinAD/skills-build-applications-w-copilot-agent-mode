import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function notFound(message: string) {
  return Object.assign(new Error(message), { status: 404 });
}

function asObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw badRequest('Request body must be an object');
  }
  return input as Record<string, unknown>;
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  const body = asObject(input);
  const { userId, teamId, type, minutes } = body;
  if (!isObjectId(userId) || !isObjectId(teamId)) {
    throw badRequest('A valid userId and teamId are required');
  }
  if (typeof type !== 'string' || !type.trim()) {
    throw badRequest('A valid activity type is required');
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw badRequest('Minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) {
    throw notFound('User or team not found');
  }

  const activity = await Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const body = asObject(input);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const mascot = typeof body.mascot === 'string' ? body.mascot.trim() : '';
  if (!name) {
    throw badRequest('Team name is required');
  }
  if (!mascot) {
    throw badRequest('Team mascot is required');
  }

  let members: string[] = [];
  if (body.members !== undefined) {
    if (!Array.isArray(body.members) || !body.members.every(isObjectId)) {
      throw badRequest('Team members must be valid user IDs');
    }
    members = [...new Set(body.members as string[])];
  }
  if (members.length > 0) {
    const count = await User.countDocuments({ _id: { $in: members } });
    if (count !== members.length) {
      throw notFound('One or more team members were not found');
    }
  }

  const team = await Team.create({ name, mascot, members });
  return team.toObject();
}

export async function getLeaderboard() {
  const teams = await Team.find().lean();
  const activities = await Activity.find().lean();
  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totals.get(team._id.toString()) ?? 0,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const email = decodeURIComponent(userEmail).trim().toLowerCase();
  const user = await User.findOne({ email }).lean();
  if (!user) {
    throw notFound('User not found');
  }

  const activity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const activityFocus = activity?.type === 'strength'
    ? 'strength'
    : activity?.type === 'run' || activity?.type === 'cycle'
      ? 'endurance'
      : null;
  const focus = activityFocus ?? user.fitnessGoal;
  const matching = await Workout.find({ focus }).lean();
  if (matching.length > 0) {
    return matching.map((workout) => ({
      ...workout,
      reason: activity
        ? `Builds ${focus} based on your recent ${activity.type} activity`
        : `Builds ${focus} based on your fitness goal`,
    }));
  }

  const fallback = await Workout.find().limit(1).lean();
  return fallback.map((workout) => ({
    ...workout,
    reason: `A general activity recommendation based on your ${focus} fitness goal`,
  }));
}

export { User };
