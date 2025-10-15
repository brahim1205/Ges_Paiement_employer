const prisma = require('../../config/prisma');

class HolidayService {
  async createHoliday(companyId, data) {
    const { date, name, isRecurring } = data;

    const holiday = await prisma.holiday.create({
      data: {
        companyId: parseInt(companyId),
        date: new Date(date),
        name,
        isRecurring: isRecurring || false,
      },
    });

    return holiday;
  }

  async getHolidays(companyId, filters = {}) {
    const { year, page = 1, limit = 10 } = filters;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      companyId: parseInt(companyId),
    };

    if (year) {
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31);
      where.date = {
        gte: startDate,
        lte: endDate,
      };
    }

    const [holidays, total] = await Promise.all([
      prisma.holiday.findMany({
        where,
        orderBy: { date: 'asc' },
        take: parseInt(limit),
        skip: offset,
      }),
      prisma.holiday.count({ where }),
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    return {
      holidays,
      total,
      totalPages,
      currentPage: parseInt(page),
      limit: parseInt(limit)
    };
  }

  async updateHoliday(companyId, holidayId, data) {
    const { date, name, isRecurring } = data;

    const holiday = await prisma.holiday.findFirst({
      where: {
        id: parseInt(holidayId),
        companyId: parseInt(companyId),
      },
    });

    if (!holiday) {
      throw new Error('Holiday not found');
    }

    const updatedHoliday = await prisma.holiday.update({
      where: { id: parseInt(holidayId) },
      data: {
        ...(date && { date: new Date(date) }),
        ...(name && { name }),
        ...(isRecurring !== undefined && { isRecurring }),
      },
    });

    return updatedHoliday;
  }

  async deleteHoliday(companyId, holidayId) {
    const holiday = await prisma.holiday.findFirst({
      where: {
        id: parseInt(holidayId),
        companyId: parseInt(companyId),
      },
    });

    if (!holiday) {
      throw new Error('Holiday not found');
    }

    await prisma.holiday.delete({
      where: { id: parseInt(holidayId) },
    });

    return { success: true, message: 'Holiday deleted successfully' };
  }

  async getHolidaysForYear(companyId, year) {
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);

    const holidays = await prisma.holiday.findMany({
      where: {
        companyId: parseInt(companyId),
        OR: [
          {
            date: {
              gte: startDate,
              lte: endDate,
            },
          },
          {
            isRecurring: true,
            date: {
              gte: new Date(2000, 0, 1), // Any recurring holiday
              lte: new Date(2000, 11, 31),
            },
          },
        ],
      },
      orderBy: { date: 'asc' },
    });

    // For recurring holidays, adjust the year
    return holidays.map(holiday => {
      if (holiday.isRecurring) {
        const holidayDate = new Date(holiday.date);
        holidayDate.setFullYear(year);
        return {
          ...holiday,
          date: holidayDate,
        };
      }
      return holiday;
    });
  }
}

module.exports = new HolidayService();