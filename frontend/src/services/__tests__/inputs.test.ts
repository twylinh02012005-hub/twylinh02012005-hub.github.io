import { describe, expect, it } from 'vitest';
import reducer, { runAutoStow, setBookings, setCraneSpeed } from '../../features/stowage/stowageSlice';
import { formatNumber } from '../../utils/math';
import { bayPlanCapacityTeu, BOOKING_WEIGHT } from '../autoStow';

const init = () => reducer(undefined, { type: 'init' });

describe('danh sách hàng', () => {
  it('đưa số nhập vô lý về giới hạn', () => {
    const [a, b] = reducer(init(), setBookings([
      { port: 'danang', count: -5, minWeight: -5, maxWeight: 99 },
      { port: 'haiphong', count: 99999.4, minWeight: Number.NaN, maxWeight: 12.5 },
    ])).bookings;
    expect(a).toEqual({ port: 'danang', count: 0, minWeight: BOOKING_WEIGHT.min, maxWeight: BOOKING_WEIGHT.max });
    expect(b).toEqual({ port: 'haiphong', count: bayPlanCapacityTeu(), minWeight: BOOKING_WEIGHT.min, maxWeight: 12.5 });
  });
  it('nhỏ nhất lớn hơn lớn nhất: không xếp và báo lỗi', () => {
    const state = [setCraneSpeed(0), setBookings([{ port: 'danang', count: 20, minWeight: 20, maxWeight: 10 }]), runAutoStow()].reduce(reducer, init());
    expect(state.containers).toEqual(init().containers);
    expect(state.notice?.text).toContain('nhỏ nhất đang lớn hơn');
  });
});

it('số làm tròn về 0 không có dấu trừ', () => {
  expect(formatNumber(-0.004, 2)).toBe('0');
  expect(formatNumber(-0.006, 2)).toBe('-0,01');
  expect(formatNumber(1.025, 3)).toBe('1,025');
});
