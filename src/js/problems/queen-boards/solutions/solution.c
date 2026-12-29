// O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
// queen covers it. Trying columns left to right emits the boards in the required order.
typedef struct {
    int n;
    int cols[9];
    bool col[9];
    // r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
    bool dg[18];
    bool udg[18];
    char*** out;
    int size;
    int cap;
} Search;

static void record(Search* s) {
    if (s->size == s->cap) {
        s->cap *= 2;
        s->out = realloc(s->out, sizeof(char**) * s->cap);
    }
    // Build fresh row strings: s->cols keeps changing as the search goes on.
    char** board = malloc(sizeof(char*) * s->n);
    for (int r = 0; r < s->n; r++) {
        board[r] = malloc(s->n + 1);
        memset(board[r], '.', s->n);
        board[r][s->cols[r]] = 'Q';
        board[r][s->n] = '\0';
    }
    s->out[s->size++] = board;
}

static void dfs(Search* s, int i) {
    int n = s->n;
    if (i == n) {
        record(s);
        return;
    }
    for (int j = 0; j < n; j++) {
        if (s->col[j] || s->dg[i + j] || s->udg[n - i + j]) continue;
        s->col[j] = s->dg[i + j] = s->udg[n - i + j] = true;
        s->cols[i] = j;
        dfs(s, i + 1);
        s->col[j] = s->dg[i + j] = s->udg[n - i + j] = false;
    }
}

char*** solveNQueens(int n, int* returnSize, int** returnColumnSizes) {
    // n <= 9, so fixed arrays sized for 9 hold every flag.
    Search s = {0};
    s.n = n;
    s.cap = 16;
    s.out = malloc(sizeof(char**) * s.cap);
    dfs(&s, 0);
    *returnSize = s.size;
    *returnColumnSizes = malloc(sizeof(int) * (s.size ? s.size : 1));
    for (int k = 0; k < s.size; k++) (*returnColumnSizes)[k] = n;
    return s.out;
}
