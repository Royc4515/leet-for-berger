// O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
// interval that has started in a min-heap keyed by size.
// C has no heap in its library, so this min-heap of (size, right) lives in a malloc'ed array.
typedef struct {
    int size, right;
} Span;

static int byLeft(const void* x, const void* y) {
    int a = (*(int* const*)x)[0], b = (*(int* const*)y)[0];
    // Comparisons instead of a - b, which is the habit that avoids overflow bugs.
    return (a > b) - (a < b);
}

// qsort has no context argument, so the query order sorts (value, index) pairs.
static int byValue(const void* x, const void* y) {
    int a = ((const int*)x)[0], b = ((const int*)y)[0];
    return (a > b) - (a < b);
}

static void spanPush(Span* heap, int* count, Span v) {
    int i = (*count)++;
    heap[i] = v;
    while (i > 0) {
        int parent = (i - 1) / 2;
        if (heap[parent].size <= heap[i].size) break;
        Span t = heap[parent];
        heap[parent] = heap[i];
        heap[i] = t;
        i = parent;
    }
}

static void spanPop(Span* heap, int* count) {
    heap[0] = heap[--*count];
    int i = 0;
    for (;;) {
        int smallest = i, left = 2 * i + 1, right = left + 1;
        if (left < *count && heap[left].size < heap[smallest].size) smallest = left;
        if (right < *count && heap[right].size < heap[smallest].size) smallest = right;
        if (smallest == i) break;
        Span t = heap[smallest];
        heap[smallest] = heap[i];
        heap[i] = t;
        i = smallest;
    }
}

int* minInterval(int** intervals, int intervalsSize, int* intervalsColSize, int* queries, int queriesSize, int* returnSize) {
    // Sort a copy of the row pointers: the caller's array is not ours to reorder.
    int** sorted = malloc(sizeof(int*) * intervalsSize);
    memcpy(sorted, intervals, sizeof(int*) * intervalsSize);
    qsort(sorted, intervalsSize, sizeof(int*), byLeft);
    int* order = malloc(sizeof(int) * 2 * queriesSize);
    for (int j = 0; j < queriesSize; j++) {
        order[2 * j] = queries[j];
        order[2 * j + 1] = j;
    }
    qsort(order, queriesSize, sizeof(int) * 2, byValue);
    int* answer = malloc(sizeof(int) * queriesSize);
    Span* heap = malloc(sizeof(Span) * intervalsSize);
    int count = 0, i = 0;
    for (int k = 0; k < queriesSize; k++) {
        int x = order[2 * k], j = order[2 * k + 1];
        while (i < intervalsSize && sorted[i][0] <= x) {
            // Both ends are inclusive, hence the + 1.
            Span s = {sorted[i][1] - sorted[i][0] + 1, sorted[i][1]};
            spanPush(heap, &count, s);
            i++;
        }
        // An interval that ended before x also ended before every later (larger) query.
        while (count > 0 && heap[0].right < x) spanPop(heap, &count);
        answer[j] = count > 0 ? heap[0].size : -1;
    }
    free(heap);
    free(order);
    free(sorted);
    *returnSize = queriesSize;
    return answer;
}
