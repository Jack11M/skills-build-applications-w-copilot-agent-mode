import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Activity, Team, User, Workout } from '../src/models/index.js';

let mongo: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
beforeEach(async () => {
  await Promise.all([Activity.deleteMany({}), Team.deleteMany({}), User.deleteMany({}), Workout.deleteMany({})]);
});

describe('Additional API behavior', () => {
  it('rejects invalid activities and missing references', async () => {
    const team = await Team.create({ name: 'Octocats', mascot: 'Mona' });
    const user = await User.create({ name: 'Mona', email: 'mona@example.com', fitnessGoal: 'endurance' });
    const ids = { userId: user._id.toString(), teamId: team._id.toString() };
    for (const missing of [
      { ...ids, userId: new mongoose.Types.ObjectId().toString() },
      { ...ids, teamId: new mongoose.Types.ObjectId().toString() },
    ]) {
      expect((await request(app).post('/api/activities').send({ ...missing, type: 'run', minutes: 30 })).status).toBe(404);
    }
    for (const invalid of [
      { type: ' ', minutes: 30 },
      { type: 'run', minutes: 0 },
      { type: 'run', minutes: -1 },
      { type: 'run', minutes: '30' },
    ]) {
      expect((await request(app).post('/api/activities').send({ ...ids, ...invalid })).status).toBe(400);
    }
    expect(await Activity.countDocuments()).toBe(0);
  });

  it('validates team input and defaults members to an empty array', async () => {
    for (const invalid of [
      { name: 'Octocats', mascot: ' ' },
      { name: 'Octocats', mascot: 'Mona', members: ['not-an-id'] },
      { name: 'Octocats', mascot: 'Mona', members: 'not-an-array' },
    ]) {
      expect((await request(app).post('/api/teams').send(invalid)).status).toBe(400);
    }
    const response = await request(app).post('/api/teams').send({ name: 'Robocats', mascot: 'Hubot' });
    expect(response.status).toBe(201);
    expect(response.body.team.members).toEqual([]);
  });

  it('includes teams without activity in the leaderboard', async () => {
    await Team.create({ name: 'Idle team', mascot: 'Mona' });
    const response = await request(app).get('/api/leaderboard');
    expect(response.body.leaderboard).toEqual([{ teamName: 'Idle team', totalPoints: 0, rank: 1 }]);
  });

  it('prefers recent matching activity and returns no unrelated workouts', async () => {
    const team = await Team.create({ name: 'Octocats', mascot: 'Mona' });
    const user = await User.create({ name: 'Mona', email: 'mona@example.com', fitnessGoal: 'endurance' });
    await Activity.create({ user: user._id, team: team._id, type: 'strength', minutes: 10, points: 10, occurredAt: new Date('2100-01-01') });
    await Workout.create([
      { title: 'Intervals', focus: 'endurance', minutes: 30, difficulty: 'moderate' },
      { title: 'Strength Circuit', focus: 'strength', minutes: 30, difficulty: 'moderate' },
    ]);
    const response = await request(app).get('/api/workouts/suggestions/mona%40example.com');
    expect(response.body.suggestions[0]).toMatchObject({ title: 'Strength Circuit', reason: expect.stringMatching(/strength.*activity/i) });

    await User.create({ name: 'No match', email: 'none@example.com', fitnessGoal: 'mobility' });
    const noMatch = await request(app).get('/api/workouts/suggestions/none%40example.com');
    expect(noMatch.status).toBe(200);
    expect(noMatch.body.suggestions).toEqual([]);
  });
});
