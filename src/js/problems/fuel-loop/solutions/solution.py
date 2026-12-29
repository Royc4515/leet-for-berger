def can_complete_circuit(gas: list[int], cost: list[int]) -> int:
    # O(n) time - a start that runs dry at station i rules out every station up to i.
    total = tank = start = 0
    for i, (g, c) in enumerate(zip(gas, cost)):
        total += g - c
        tank += g - c
        if tank < 0:
            # Every station since `start` was reached with fuel to spare and still failed here,
            # so starting at one of them with an empty tank fails too.
            start = i + 1
            tank = 0
    # The scan only proves the stretch from `start` to the end; the total proves the wrap-around.
    return start if total >= 0 else -1
