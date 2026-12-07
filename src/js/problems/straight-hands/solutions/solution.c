// O(n log n) time - the smallest card left can only start a group, so that group is forced.
static int ascending(const void* x, const void* y) {
    int a = *(const int*)x, b = *(const int*)y;
    return (a > b) - (a < b);
}

bool isNStraightHand(int* hand, int handSize, int groupSize) {
    if (handSize % groupSize != 0) return false;
    qsort(hand, handSize, sizeof(int), ascending);
    // Distinct values with their counts, ascending: a sorted array stands in for an ordered map.
    int* vals = malloc(handSize * sizeof(int));
    int* cnt = malloc(handSize * sizeof(int));
    int m = 0;
    for (int i = 0; i < handSize; i++) {
        if (m > 0 && vals[m - 1] == hand[i]) {
            cnt[m - 1]++;
        } else {
            vals[m] = hand[i];
            cnt[m++] = 1;
        }
    }
    bool ok = true;
    for (int i = 0; i < m && ok; i++) {
        int c = cnt[i];
        if (c == 0) continue;
        // All c copies start their own group, so the next groupSize - 1 distinct values must be
        // exactly vals[i] + 1, vals[i] + 2, ... with at least c copies each.
        for (int k = 0; k < groupSize; k++) {
            int j = i + k;
            if (j >= m || vals[j] != vals[i] + k || cnt[j] < c) {
                ok = false;
                break;
            }
            cnt[j] -= c;
        }
    }
    free(vals);
    free(cnt);
    return ok;
}
