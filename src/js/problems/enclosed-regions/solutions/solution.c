// O(m * n) time - flood once from the 'O' cells on the edge instead of searching from every
// interior 'O'. An explicit stack, because one corridor can be ~20,000 cells deep. The rows are
// writable heap strings, so the board is edited in place and returned with its size.
static void mark(char** board, int i, int j, int n, int* stack, int* top) {
    // '.' marks a safe cell when it is pushed, so no cell enters the stack twice.
    if (board[i][j] == 'O') {
        board[i][j] = '.';
        stack[(*top)++] = i * n + j;
    }
}

char** fillEnclosed(char** board, int boardSize, int* returnSize) {
    int m = boardSize, n = strlen(board[0]);
    // Each cell is pushed at most once (marked on push), so m * n slots are enough.
    int* stack = malloc(sizeof(int) * m * n);
    int top = 0;
    for (int i = 0; i < m; i++) {
        mark(board, i, 0, n, stack, &top);
        mark(board, i, n - 1, n, stack, &top);
    }
    for (int j = 0; j < n; j++) {
        mark(board, 0, j, n, stack, &top);
        mark(board, m - 1, j, n, stack, &top);
    }
    int dirs[5] = {-1, 0, 1, 0, -1};
    while (top > 0) {
        int cell = stack[--top];
        int r = cell / n, c = cell % n;
        for (int k = 0; k < 4; k++) {
            int x = r + dirs[k], y = c + dirs[k + 1];
            if (x >= 0 && x < m && y >= 0 && y < n) mark(board, x, y, n, stack, &top);
        }
    }
    free(stack);
    // Whatever the edge flood missed is still 'O', so it is enclosed.
    for (int i = 0; i < m; i++)
        for (int j = 0; j < n; j++) board[i][j] = board[i][j] == '.' ? 'O' : 'X';
    *returnSize = m;
    return board;
}
