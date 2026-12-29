// O(n) - carry from the right; the first digit below 9 absorbs it and nothing to its left changes.
int* digitIncrement(int* digits, int digitsSize, int* returnSize) {
    // The caller owns digits, so copy into a malloc'd result with room for one extra leading digit.
    int* out = malloc(sizeof(int) * (digitsSize + 1));
    for (int i = digitsSize - 1; i >= 0; i--) {
        if (digits[i] < 9) {
            memcpy(out, digits, sizeof(int) * digitsSize);
            out[i]++;
            for (int j = i + 1; j < digitsSize; j++) out[j] = 0;
            *returnSize = digitsSize;
            return out;
        }
    }
    // Every digit was 9, so the number was 10^n - 1 and the answer is 10^n.
    out[0] = 1;
    for (int j = 1; j <= digitsSize; j++) out[j] = 0;
    *returnSize = digitsSize + 1;
    return out;
}
