
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const getPagination = (query = {}) => {
    const pageValue = query.page ?? String(DEFAULT_PAGE);
    const limitValue = query.limit ?? String(DEFAULT_LIMIT);

    const isPositiveInteger = (value) =>
        typeof value === "string" &&
        /^[1-9]\d*$/.test(value) &&
        Number.isSafeInteger(Number(value));

    if (
        !isPositiveInteger(pageValue) ||
        !isPositiveInteger(limitValue)
    ) {
        return {
            valid: false,
            message: "Page and limit must be positive integers"
        };
    }

    const page = Number(pageValue);
    const limit = Number(limitValue);

    if (limit > MAX_LIMIT) {
        return {
            valid: false,
            message: `Limit cannot exceed ${MAX_LIMIT}`
        };
    }

    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
        return {
            valid: false,
            message: "Requested page is too large"
        };
    }

    return {
        valid: true,
        page,
        limit,
        skip
    };
};

module.exports = getPagination;
