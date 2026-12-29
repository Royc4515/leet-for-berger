# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0853.Car%20Fleet/Solution.py
def car_fleet(target: int, position: list[int], speed: list[int]) -> int:
    # O(n log n) - sort cars from the front; a car starts a new convoy only when it would arrive
    # strictly later than the convoy ahead, otherwise it catches that convoy by the target.
    order = sorted(range(len(position)), key=lambda i: position[i], reverse=True)
    convoys = 0
    # Arrival time of the convoy ahead as lead_dist / lead_speed; 0 / 1 before the first car.
    lead_dist, lead_speed = 0, 1
    for i in order:
        dist = target - position[i]
        # Cross-multiplied instead of divided: exact, so equal times stay equal.
        if dist * lead_speed > lead_dist * speed[i]:
            convoys += 1
            lead_dist, lead_speed = dist, speed[i]
    return convoys
