// O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.

// The statement's order: squared distance, then x, then y. A strict order, so ties at the
// cut-off follow the rule. Comparisons instead of a - b, the habit that avoids overflow bugs.
static int byRule(const int* a, const int* b) {
    int da = a[0] * a[0] + a[1] * a[1], db = b[0] * b[0] + b[1] * b[1];
    if (da != db) return (da > db) - (da < db);
    if (a[0] != b[0]) return (a[0] > b[0]) - (a[0] < b[0]);
    return (a[1] > b[1]) - (a[1] < b[1]);
}

static int byRuleQsort(const void* x, const void* y) {
    return byRule(*(int* const*)x, *(int* const*)y);
}

static void siftDown(int** heap, int size, int i) {
    for (;;) {
        int top = i, l = 2 * i + 1, r = l + 1;
        if (l < size && byRule(heap[l], heap[top]) > 0) top = l;
        if (r < size && byRule(heap[r], heap[top]) > 0) top = r;
        if (top == i) return;
        int* t = heap[i];
        heap[i] = heap[top];
        heap[top] = t;
        i = top;
    }
}

int** kClosest(int** points, int pointsSize, int* pointsColSize, int k, int* returnSize, int** returnColumnSizes) {
    // The heap holds pointers into the caller's rows; copies are made only for the k survivors.
    int** heap = malloc(sizeof(int*) * k);
    int size = 0;
    for (int i = 0; i < pointsSize; i++) {
        int* p = points[i];
        if (size < k) {
            int j = size++;
            heap[j] = p;
            // Sift up: a new point climbs while it ranks behind its parent.
            while (j > 0 && byRule(heap[j], heap[(j - 1) / 2]) > 0) {
                int* t = heap[j];
                heap[j] = heap[(j - 1) / 2];
                heap[(j - 1) / 2] = t;
                j = (j - 1) / 2;
            }
        } else if (byRule(p, heap[0]) < 0) {
            // Only a point that ranks ahead of the worst kept one can enter the answer.
            heap[0] = p;
            siftDown(heap, size, 0);
        }
    }
    // The heap is in heap order, not answer order: one final sort of k points.
    qsort(heap, size, sizeof(int*), byRuleQsort);
    int** out = malloc(sizeof(int*) * size);
    *returnColumnSizes = malloc(sizeof(int) * size);
    for (int i = 0; i < size; i++) {
        out[i] = malloc(sizeof(int) * 2);
        out[i][0] = heap[i][0];
        out[i][1] = heap[i][1];
        (*returnColumnSizes)[i] = 2;
    }
    free(heap);
    *returnSize = size;
    return out;
}
