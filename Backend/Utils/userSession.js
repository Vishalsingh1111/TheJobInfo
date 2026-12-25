import mongoose from "mongoose";
import User from "../Modal/User.modal.js";

export async function findUserForSession(subject, projection) {
    const userId = String(subject);
    if (mongoose.isObjectIdOrHexString(userId)) {
        let query = User.findById(userId);
        if (projection) query = query.select(projection);
        const user = await query;
        if (user) return user;
    }

    let query = User.findOne({ googleId: userId });
    if (projection) query = query.select(projection);
    return query;
}
