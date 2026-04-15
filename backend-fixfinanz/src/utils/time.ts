import { BadRequestException } from "@nestjs/common";

// Format the time values
export const formatTime = (timeStr: string) => {
            
    // If it's already in HH:mm:ss format, return as is
    if (/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(timeStr)) {
        return timeStr;
    }

    // If it's in HH:mm format, add seconds
    if (/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(timeStr)) {
        return `${timeStr}:00`;
    }

    // Try to parse as ISO date string
    const date = new Date(timeStr);
    if (!isNaN(date.getTime())) {
        return date.toTimeString().split(' ')[0];
    }

    throw new BadRequestException(`Invalid time format: ${timeStr}. Expected format: HH:mm or HH:mm:ss`);
};