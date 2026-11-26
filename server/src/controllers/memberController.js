import * as memberService from '../services/memberService.js';

export async function createMember(req, res, next) {
  try {
    const result = await memberService.registerMember(req.body);
    const status = result.isReplay ? 200 : 201;
    res.status(status).json({
      success: true,
      data: result.member,
      message: result.isReplay ? 'Member registration already processed (idempotent replay)' : 'Member created successfully'
    });
  } catch (error) {
    next(error);
  }
}

export async function listMembers(req, res, next) {
  try {
    const result = await memberService.getMembers(req.query);
    res.status(200).json({
      success: true,
      data: result.members,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
}

export async function getMember(req, res, next) {
  try {
    const member = await memberService.getMemberById(req.params.id);
    res.status(200).json({
      success: true,
      data: member
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMember(req, res, next) {
  try {
    const updated = await memberService.updateMember(req.params.id, req.body);
    res.status(200).json({
      success: true,
      data: updated,
      message: 'Member updated successfully'
    });
  } catch (error) {
    next(error);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const { status } = req.body;
    const updated = await memberService.updateMemberStatus(req.params.id, status);
    res.status(200).json({
      success: true,
      data: updated,
      message: `Member status updated to ${updated.status}`
    });
  } catch (error) {
    next(error);
  }
}
